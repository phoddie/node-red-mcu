/*
	Native tokenizer and parser for cheerio's parseDocument (HTML node)

	A port of the Tokenizer and Parser of htmlparser2 10.1.0 and of the EntityDecoder of
	entities 7.0.1, the versions bundle/build.mjs bundles; it checks them, so that an update
	of either package is reviewed here too. cheerio.js calls it from parseDocument. It calls the handler (DomHandler) methods that the JavaScript Parser
	calls, in the same order and with the same arguments. Each function below keeps the
	name and structure of the JavaScript it ports, so the two can be compared side by side.

	Differences from the JavaScript:
	- The tokenizer scans the UTF-8 bytes of the string. Every decision depends only on
	  ASCII characters, and every state treats a non-ASCII UTF-16 code unit and a non-ASCII
	  byte the same way, so the events are the same.
	- Consecutive text (text, character references, text) is delivered in one ontext call.
	  DomHandler appends consecutive ontext calls to one Text node, so the DOM is the same.
	- A character reference whose value is a surrogate pair (&Afr;) is one code point. The
	  JavaScript decoder emits the two surrogates separately, which XS concatenates as two
	  lone surrogates.
	- Handler methods are looked up once. onparserinit, onreset, onopentagname, onattribute
	  and onerror are not called: DomHandler uses onparserinit only for indices, and does
	  not implement the others.
	- Attributes are defined on attribs, not set. Setting "__proto__" calls the setter (which a
	  stripped build removes) and setting a name inherited from a frozen Object.prototype
	  ("constructor") throws. Node-RED's parse5 adapter puts attributes in Object.create(null),
	  so they are own properties there too.
	- startIndex and endIndex are not maintained, so the JavaScript wrapper uses the
	  JavaScript Parser when withStartIndices or withEndIndices is set.
	- With kNormalizeNewlines (HTML), CR LF and CR become LF in the strings copied from the
	  input, as parse5, which Node-RED uses, normalizes the input before tokenizing. The
	  tokenizer treats CR and LF the same (both whitespace, neither in a sequence), and a
	  section never ends between the CR and LF of a pair, so normalizing as strings are copied
	  gives the same result without a normalized copy of the input. Characters from character
	  references (&#13;) are not normalized, as parse5 normalizes before decoding them.

	Memory: the input string is read in place. Chunk memory moves when the garbage
	collector compacts, so the input is re-fetched with mxSource() after anything that can
	allocate, and text runs are tracked as byte offsets. Text and attribute values that
	include character references are assembled in C buffers. The decode tree is a
	preloaded (flash) ArrayBuffer.

	htmlparser2: Copyright 2010, 2011, Chris Winberry <chris@winberry.net>. All rights reserved.

	Permission is hereby granted, free of charge, to any person obtaining a copy
	of this software and associated documentation files (the "Software"), to
	deal in the Software without restriction, including without limitation the
	rights to use, copy, modify, merge, publish, distribute, sublicense, and/or
	sell copies of the Software, and to permit persons to whom the Software is
	furnished to do so, subject to the following conditions:

	The above copyright notice and this permission notice shall be included in
	all copies or substantial portions of the Software.

	THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
	IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
	FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
	AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
	LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
	FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS
	IN THE SOFTWARE.

	entities: Copyright (c) Felix Böhm. All rights reserved.

	Redistribution and use in source and binary forms, with or without modification, are
	permitted provided that the following conditions are met:

	Redistributions of source code must retain the above copyright notice, this list of
	conditions and the following disclaimer.

	Redistributions in binary form must reproduce the above copyright notice, this list of
	conditions and the following disclaimer in the documentation and/or other materials
	provided with the distribution.

	THIS IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR
	IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF
	MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL
	THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
	SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT
	OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
	INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT,
	STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF
	THE USE OF THIS, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
*/

#include "xsmc.h"
#include "xsHost.h"
#include "mc.xs.h"			// for xsID_ values

// options, computed by the JavaScript wrapper exactly as Parser and Tokenizer compute them
#define kXMLMode					(1 << 0)
#define kDecodeEntities				(1 << 1)
#define kLowerCaseTags				(1 << 2)
#define kLowerCaseAttributeNames	(1 << 3)
#define kRecognizeSelfClosing		(1 << 4)
#define kRecognizeCDATA				(1 << 5)
#define kNormalizeNewlines			(1 << 6)		// not a Parser option: CR LF and CR become LF, as parse5 does

typedef struct {
	const char		*name;
	uint32_t		implies;		// openImpliesClose: the names this tag closes, as kClose_ bits
	uint32_t		bit;			// this name's kClose_ bit, if any set of openImpliesClose has it
	uint8_t			flags;
} HTMLTag;

#define kTagVoid			(1 << 0)		// voidElements
#define kTagForeign			(1 << 1)		// foreignContextElements
#define kTagIntegration		(1 << 2)		// htmlIntegrationElements
#define kTagP				(1 << 3)
#define kTagBR				(1 << 4)

#include "modHTMLParserTags.h"	// generated by bundle/build.mjs from htmlparser2's Parser.js

enum {		// Tokenizer State
	Text = 1,
	BeforeTagName,
	InTagName,
	InSelfClosingTag,
	BeforeClosingTagName,
	InClosingTagName,
	AfterClosingTagName,
	BeforeAttributeName,
	InAttributeName,
	AfterAttributeName,
	BeforeAttributeValue,
	InAttributeValueDq,
	InAttributeValueSq,
	InAttributeValueNq,
	BeforeDeclaration,
	InDeclaration,
	InProcessingInstruction,
	BeforeComment,
	CDATASequence,
	InSpecialComment,
	InCommentLike,
	BeforeSpecialS,
	BeforeSpecialT,
	SpecialStartSequence,
	InSpecialTag,
	InEntity
};

// Tokenizer Sequences
static const uint8_t gCdata[] = { 0x43, 0x44, 0x41, 0x54, 0x41, 0x5b };				// CDATA[
static const uint8_t gCdataEnd[] = { 0x5d, 0x5d, 0x3e };							// ]]>
static const uint8_t gCommentEnd[] = { 0x2d, 0x2d, 0x3e };							// -->
static const uint8_t gScriptEnd[] = { 0x3c, 0x2f, 0x73, 0x63, 0x72, 0x69, 0x70, 0x74 };	// </script
static const uint8_t gStyleEnd[] = { 0x3c, 0x2f, 0x73, 0x74, 0x79, 0x6c, 0x65 };		// </style
static const uint8_t gTitleEnd[] = { 0x3c, 0x2f, 0x74, 0x69, 0x74, 0x6c, 0x65 };		// </title
static const uint8_t gTextareaEnd[] = { 0x3c, 0x2f, 0x74, 0x65, 0x78, 0x74, 0x61, 0x72, 0x65, 0x61 };	// </textarea
static const uint8_t gXmpEnd[] = { 0x3c, 0x2f, 0x78, 0x6d, 0x70 };					// </xmp

enum {		// EntityDecoderState
	EntityStart = 0,
	NumericStart,
	NumericDecimal,
	NumericHex,
	NamedEntity
};

enum {		// DecodingMode
	Legacy = 0,
	Strict,
	Attribute
};

// BinTrieFlags
#define VALUE_LENGTH	0xC000
#define FLAG13			0x2000
#define BRANCH_LENGTH	0x1F80
#define JUMP_TABLE		0x007F

enum {
	kAccumulatorEmpty = 0,
	kAccumulatorSlice,
	kAccumulatorBuffer
};

typedef struct {			// a string being assembled: a slice of the input until something else is appended
	int32_t			start;
	int32_t			end;
	char			*buffer;
	int32_t			length;
	int32_t			size;
	uint8_t			mode;
} HTMLAccumulatorRecord, *HTMLAccumulator;

typedef struct {
	uint32_t		hash;
	uint32_t		bit;
	uint8_t			flags;
} HTMLNameRecord, *HTMLName;

enum {		// xsVar indices
	vOnText = 0,			// handler methods, in the order of gHandlerIDs
	vOnOpenTag,
	vOnCloseTag,
	vOnComment,
	vOnCommentEnd,
	vOnCDATAStart,
	vOnCDATAEnd,
	vOnProcessingInstruction,
	vOnEnd,
	vStack,					// Parser.stack, bottom first
	vAttribNames,			// the attribute names set on vAttribs
	vTagName,				// Parser.tagname
	vAttribName,			// Parser.attribname
	vAttribs,				// Parser.attribs
	vText,
	vArg0,
	vArg1,
	vArg2,
	vCount
};

#define kHandlerCount (vOnEnd + 1)

typedef struct {
	// Tokenizer
	int32_t			length;
	int32_t			index;
	int32_t			sectionStart;
	int32_t			entityStart;
	uint8_t			state;
	uint8_t			baseState;
	uint8_t			isSpecial;
	uint8_t			flags;
	const uint8_t	*currentSequence;
	int32_t			currentSequenceLength;
	int32_t			sequenceIndex;

	// EntityDecoder
	uint8_t			decoderState;
	uint8_t			decodeMode;
	int32_t			consumed;
	int32_t			result;
	int32_t			treeIndex;
	int32_t			excess;
	int32_t			runConsumed;

	// Parser
	uint8_t			htmlMode;
	uint8_t			hasAttribs;		// Parser.attribs is not null
	uint16_t		handlers;		// a bit for each handler method present
	HTMLNameRecord	tag;			// Parser.tagname
	HTMLName		stack;			// Parser.stack, bottom first
	int32_t			stackCount;
	int32_t			stackSize;
	uint8_t			*foreignContext;	// Parser.foreignContext, bottom first
	int32_t			foreignContextCount;
	int32_t			foreignContextSize;
	uint32_t		*attribHashes;	// hashes of vAttribNames
	int32_t			attribCount;
	int32_t			attribSize;
	char			*scratch;		// a closing tag name
	int32_t			scratchSize;

	HTMLAccumulatorRecord	text;	// pending ontext
	HTMLAccumulatorRecord	value;	// Parser.attribvalue
} HTMLParserRecord, *HTMLParser;

#define mxSource() ((const uint8_t *)xsmcToString(xsArg(0)))
#define mxHas(P, V) ((P)->handlers & (1 << (V)))

static void parserAttribData(xsMachine *the, HTMLParser p, int32_t start, int32_t end);
static void parserText(xsMachine *the, HTMLParser p, int32_t start, int32_t end);
static void stateInTagName(xsMachine *the, HTMLParser p, uint8_t c);
static void stateBeforeAttributeName(xsMachine *the, HTMLParser p, uint8_t c);
static void stateInClosingTagName(xsMachine *the, HTMLParser p, uint8_t c);
static void stateAfterClosingTagName(xsMachine *the, HTMLParser p, uint8_t c);
static void stateAfterAttributeName(xsMachine *the, HTMLParser p, uint8_t c);
static void stateInAttributeValueNoQuotes(xsMachine *the, HTMLParser p, uint8_t c);
static void stateInDeclaration(xsMachine *the, HTMLParser p, uint8_t c);

/*
	helpers
*/

static void *htmlGrow(xsMachine *the, void *buffer, int32_t *size, int32_t needed, int32_t elementSize)
{
	int32_t newSize;
	if (needed <= *size)
		return buffer;
	newSize = (needed < 16) ? 16 : (needed * 3) >> 1;
	buffer = c_realloc(buffer, newSize * elementSize);
	if (!buffer)
		xsUnknownError("not enough memory");
	*size = newSize;
	return buffer;
}

static uint32_t htmlHash(const char *s)
{
	uint32_t hash = 2166136261U;
	while (*s)
		hash = (hash ^ (uint8_t)*s++) * 16777619U;
	return hash;
}

static void htmlLookup(const char *name, HTMLName info, uint32_t *implies)
{
	int lo = 0, hi = (int)(sizeof(gTags) / sizeof(gTags[0])) - 1;
	info->hash = htmlHash(name);
	while (lo <= hi) {
		int mid = (lo + hi) >> 1;
		int order = c_strcmp(name, gTags[mid].name);
		if (order < 0)
			hi = mid - 1;
		else if (order > 0)
			lo = mid + 1;
		else {
			info->bit = gTags[mid].bit;
			info->flags = gTags[mid].flags;
			if (implies) *implies = gTags[mid].implies;
			return;
		}
	}
	info->bit = 0;
	info->flags = 0;
	if (implies) *implies = 0;
}

// the length of input[start, end) with CR LF and CR as LF. The input ends with a NUL, so input[end] can be read.
static int32_t htmlCopyLength(HTMLParser p, const uint8_t *input, int32_t start, int32_t end)
{
	int32_t length = end - start, i;
	if (p->flags & kNormalizeNewlines) {
		for (i = start; i < end; i++) {
			if (('\r' == input[i]) && ('\n' == input[i + 1]))
				length--;
		}
	}
	return length;
}

// copy input[start, end) to dst, with CR LF and CR as LF; returns the length copied
static int32_t htmlCopy(HTMLParser p, char *dst, const uint8_t *input, int32_t start, int32_t end)
{
	int32_t i;
	char *d;
	if (!(p->flags & kNormalizeNewlines)) {
		c_memcpy(dst, input + start, end - start);
		return end - start;
	}
	d = dst;
	for (i = start; i < end; i++) {
		uint8_t c = input[i];
		if ('\r' == c) {
			if ('\n' == input[i + 1])
				continue;
			c = '\n';
		}
		*d++ = (char)c;
	}
	return (int32_t)(d - dst);
}

// as fxUTF8Encode
static int32_t htmlEncode(char *p, uint32_t c)
{
	if (c == 0) {
		p[0] = (char)0xC0;
		p[1] = (char)0x80;
		return 2;
	}
	if (c < 0x80) {
		p[0] = (char)c;
		return 1;
	}
	if (c < 0x800) {
		p[0] = (char)(0xC0 | (c >> 6));
		p[1] = (char)(0x80 | (c & 0x3F));
		return 2;
	}
	if (c < 0x10000) {
		p[0] = (char)(0xE0 | (c >> 12));
		p[1] = (char)(0x80 | ((c >> 6) & 0x3F));
		p[2] = (char)(0x80 | (c & 0x3F));
		return 3;
	}
	p[0] = (char)(0xF0 | (c >> 18));
	p[1] = (char)(0x80 | ((c >> 12) & 0x3F));
	p[2] = (char)(0x80 | ((c >> 6) & 0x3F));
	p[3] = (char)(0x80 | (c & 0x3F));
	return 4;
}

// a slice of the input as a string; lowercase as String.prototype.toLowerCase
static void htmlSlice(xsMachine *the, HTMLParser p, xsSlot *slot, int32_t start, int32_t end, int lower)
{
	int32_t length, i;
	char *dst;
	int nonASCII = 0;
	if (end <= start) {
		xsmcSetString(*slot, "");
		return;
	}
	length = htmlCopyLength(p, mxSource(), start, end);
	xsmcSetStringBuffer(*slot, NULL, length);
	dst = xsmcToString(*slot);
	htmlCopy(p, dst, mxSource(), start, end);
	if (lower) {
		for (i = 0; i < length; i++) {
			uint8_t c = (uint8_t)dst[i];
			if (('A' <= c) && (c <= 'Z'))
				dst[i] = (char)(c | 0x20);
			else if (c & 0x80)
				nonASCII = 1;
		}
		if (nonASCII)
			xsmcCall(*slot, *slot, xsID_toLowerCase, NULL);
	}
}

static void accumulatorReserve(xsMachine *the, HTMLAccumulator a, int32_t more)
{
	a->buffer = htmlGrow(the, a->buffer, &a->size, a->length + more, 1);
}

static void accumulatorToBuffer(xsMachine *the, HTMLParser p, HTMLAccumulator a)
{
	if (kAccumulatorSlice == a->mode) {
		a->length = 0;
		accumulatorReserve(the, a, a->end - a->start);
		a->length = htmlCopy(p, a->buffer, mxSource(), a->start, a->end);
	}
	else if (kAccumulatorEmpty == a->mode)
		a->length = 0;
	a->mode = kAccumulatorBuffer;
}

static void accumulatorSlice(xsMachine *the, HTMLParser p, HTMLAccumulator a, int32_t start, int32_t end)
{
	if (end <= start)
		return;
	if (kAccumulatorEmpty == a->mode) {
		a->mode = kAccumulatorSlice;
		a->start = start;
		a->end = end;
		return;
	}
	if ((kAccumulatorSlice == a->mode) && (a->end == start)) {
		a->end = end;
		return;
	}
	accumulatorToBuffer(the, p, a);
	accumulatorReserve(the, a, end - start);
	a->length += htmlCopy(p, a->buffer + a->length, mxSource(), start, end);
}

static void accumulatorBytes(xsMachine *the, HTMLParser p, HTMLAccumulator a, const char *bytes, int32_t length)
{
	accumulatorToBuffer(the, p, a);
	accumulatorReserve(the, a, length);
	c_memcpy(a->buffer + a->length, bytes, length);
	a->length += length;
}

static void accumulatorCodePoint(xsMachine *the, HTMLParser p, HTMLAccumulator a, uint32_t c)
{
	char bytes[4];
	accumulatorBytes(the, p, a, bytes, htmlEncode(bytes, c));
}

// the accumulated string; the accumulator is then empty
static void accumulatorString(xsMachine *the, HTMLParser p, HTMLAccumulator a, xsSlot *slot)
{
	if (kAccumulatorSlice == a->mode) {
		xsmcSetStringBuffer(*slot, NULL, htmlCopyLength(p, mxSource(), a->start, a->end));
		htmlCopy(p, xsmcToString(*slot), mxSource(), a->start, a->end);
	}
	else if (kAccumulatorBuffer == a->mode)
		xsmcSetStringBuffer(*slot, a->buffer, a->length);
	else
		xsmcSetString(*slot, "");
	a->mode = kAccumulatorEmpty;
	a->length = 0;
}

/*
	handler calls: pending text is delivered before any other handler method is called
*/

static void handlerFlush(xsMachine *the, HTMLParser p)
{
	if (kAccumulatorEmpty == p->text.mode)
		return;
	accumulatorString(the, p, &p->text, &xsVar(vText));
	if (mxHas(p, vOnText))
		xsCallFunction1(xsVar(vOnText), xsArg(1), xsVar(vText));
}

static void handlerCall0(xsMachine *the, HTMLParser p, int method)
{
	handlerFlush(the, p);
	xsCallFunction0(xsVar(method), xsArg(1));
}

static void handlerCall1(xsMachine *the, HTMLParser p, int method, int arg0)
{
	handlerFlush(the, p);
	xsCallFunction1(xsVar(method), xsArg(1), xsVar(arg0));
}

static void handlerCall2(xsMachine *the, HTMLParser p, int method, int arg0, int arg1)
{
	handlerFlush(the, p);
	xsCallFunction2(xsVar(method), xsArg(1), xsVar(arg0), xsVar(arg1));
}

static void handlerCloseTag(xsMachine *the, HTMLParser p, int name, int isImplied)
{
	handlerFlush(the, p);
	xsCallFunction2(xsVar(vOnCloseTag), xsArg(1), xsVar(name), isImplied ? xsTrue : xsFalse);
}

static void handlerOpenTag(xsMachine *the, HTMLParser p, int name, int attribs, int isImplied)
{
	handlerFlush(the, p);
	xsCallFunction3(xsVar(vOnOpenTag), xsArg(1), xsVar(name), xsVar(attribs), isImplied ? xsTrue : xsFalse);
}

/*
	Parser
*/

static int parserIsVoidElement(HTMLParser p, HTMLName name)
{
	return p->htmlMode && (name->flags & kTagVoid);
}

static void parserPushForeignContext(xsMachine *the, HTMLParser p, uint8_t value)
{
	p->foreignContext = htmlGrow(the, p->foreignContext, &p->foreignContextSize, p->foreignContextCount + 1, sizeof(uint8_t));
	p->foreignContext[p->foreignContextCount++] = value;
}

// Parser.ontext
static void parserText(xsMachine *the, HTMLParser p, int32_t start, int32_t end)
{
	accumulatorSlice(the, p, &p->text, start, end);
}

// Parser.ontextentity
static void parserTextEntity(xsMachine *the, HTMLParser p, uint32_t c)
{
	accumulatorCodePoint(the, p, &p->text, c);
}

// Parser.emitOpenTag, with the name in vTagName
static void parserEmitOpenTag(xsMachine *the, HTMLParser p)
{
	uint32_t implies;
	htmlLookup(xsmcToString(xsVar(vTagName)), &p->tag, &implies);
	if (p->htmlMode && implies) {
		while ((p->stackCount > 0) && (implies & p->stack[p->stackCount - 1].bit)) {
			p->stackCount -= 1;
			if (mxHas(p, vOnCloseTag)) {
				xsmcGetIndex(xsVar(vArg0), xsVar(vStack), p->stackCount);
				handlerCloseTag(the, p, vArg0, 1);
			}
		}
	}
	if (!parserIsVoidElement(p, &p->tag)) {
		p->stack = htmlGrow(the, p->stack, &p->stackSize, p->stackCount + 1, sizeof(HTMLNameRecord));
		p->stack[p->stackCount] = p->tag;
		xsmcSetIndex(xsVar(vStack), p->stackCount, xsVar(vTagName));
		p->stackCount += 1;
		if (p->htmlMode) {
			if (p->tag.flags & kTagForeign)
				parserPushForeignContext(the, p, 1);
			else if (p->tag.flags & kTagIntegration)
				parserPushForeignContext(the, p, 0);
		}
	}
	if (mxHas(p, vOnOpenTag)) {
		xsmcSetNewObject(xsVar(vAttribs));
		p->hasAttribs = 1;
		p->attribCount = 0;
	}
}

// Parser.endOpenTag
static void parserEndOpenTag(xsMachine *the, HTMLParser p, int isImplied)
{
	if (p->hasAttribs) {
		handlerOpenTag(the, p, vTagName, vAttribs, isImplied);
		p->hasAttribs = 0;
	}
	if (mxHas(p, vOnCloseTag) && parserIsVoidElement(p, &p->tag))
		handlerCloseTag(the, p, vTagName, 1);
	xsmcSetString(xsVar(vTagName), "");
	p->tag.hash = htmlHash("");
	p->tag.bit = 0;
	p->tag.flags = 0;
}

// Parser.onopentagname
static void parserOpenTagName(xsMachine *the, HTMLParser p, int32_t start, int32_t end)
{
	htmlSlice(the, p, &xsVar(vTagName), start, end, p->flags & kLowerCaseTags);
	parserEmitOpenTag(the, p);
}

// Parser.onopentagend
static void parserOpenTagEnd(xsMachine *the, HTMLParser p)
{
	parserEndOpenTag(the, p, 0);
}

// Parser.closeCurrentTag
static void parserCloseCurrentTag(xsMachine *the, HTMLParser p, int isOpenImplied)
{
	HTMLNameRecord tag = p->tag;
	xsVar(vArg1) = xsVar(vTagName);
	parserEndOpenTag(the, p, isOpenImplied);
	if (p->stackCount && (p->stack[p->stackCount - 1].hash == tag.hash)) {
		xsmcGetIndex(xsVar(vArg0), xsVar(vStack), p->stackCount - 1);
		if (!c_strcmp(xsmcToString(xsVar(vArg0)), xsmcToString(xsVar(vArg1)))) {
			if (mxHas(p, vOnCloseTag))
				handlerCloseTag(the, p, vArg1, !isOpenImplied);
			p->stackCount -= 1;
		}
	}
}

// Parser.onclosetag
static void parserCloseTag(xsMachine *the, HTMLParser p, int32_t start, int32_t end)
{
	HTMLNameRecord name;
	int32_t length = end - start, i, pos;
	const uint8_t *src;
	int nonASCII = 0, lower = p->flags & kLowerCaseTags;

	// the name, in scratch
	p->scratch = htmlGrow(the, p->scratch, &p->scratchSize, length + 1, 1);
	src = mxSource() + start;
	for (i = 0; i < length; i++) {
		uint8_t c = src[i];
		if (lower && ('A' <= c) && (c <= 'Z'))
			c |= 0x20;
		else if (c & 0x80)
			nonASCII = 1;
		p->scratch[i] = (char)c;
	}
	p->scratch[length] = 0;
	if (lower && nonASCII) {
		const char *s;
		htmlSlice(the, p, &xsVar(vArg2), start, end, 1);
		s = xsmcToString(xsVar(vArg2));
		length = (int32_t)c_strlen(s);
		p->scratch = htmlGrow(the, p->scratch, &p->scratchSize, length + 1, 1);
		c_memcpy(p->scratch, xsmcToString(xsVar(vArg2)), length + 1);
	}
	htmlLookup(p->scratch, &name, NULL);

	if (p->htmlMode && (name.flags & (kTagForeign | kTagIntegration))) {
		if (p->foreignContextCount)
			p->foreignContextCount -= 1;
	}
	if (!parserIsVoidElement(p, &name)) {
		pos = -1;
		for (i = p->stackCount - 1; i >= 0; i--) {
			if (p->stack[i].hash == name.hash) {
				xsmcGetIndex(xsVar(vArg0), xsVar(vStack), i);
				if (!c_strcmp(xsmcToString(xsVar(vArg0)), p->scratch)) {
					pos = i;
					break;
				}
			}
		}
		if (pos >= 0) {
			while (p->stackCount > pos) {
				p->stackCount -= 1;
				if (mxHas(p, vOnCloseTag)) {
					xsmcGetIndex(xsVar(vArg0), xsVar(vStack), p->stackCount);
					handlerCloseTag(the, p, vArg0, p->stackCount != pos);
				}
			}
		}
		else if (p->htmlMode && (name.flags & kTagP)) {
			// Implicit open before close
			xsmcSetString(xsVar(vTagName), "p");
			parserEmitOpenTag(the, p);
			parserCloseCurrentTag(the, p, 1);
		}
	}
	else if (p->htmlMode && (name.flags & kTagBR)) {
		// We can't use `emitOpenTag` for implicit open, as `br` would be implicitly closed.
		if (mxHas(p, vOnOpenTag)) {
			xsmcSetString(xsVar(vArg0), "br");
			xsmcSetNewObject(xsVar(vArg1));
			handlerOpenTag(the, p, vArg0, vArg1, 1);
		}
		if (mxHas(p, vOnCloseTag)) {
			xsmcSetString(xsVar(vArg0), "br");
			handlerCloseTag(the, p, vArg0, 0);
		}
	}
}

// Parser.onselfclosingtag
static void parserSelfClosingTag(xsMachine *the, HTMLParser p)
{
	if ((p->flags & kRecognizeSelfClosing) || (p->foreignContextCount && p->foreignContext[p->foreignContextCount - 1]))
		parserCloseCurrentTag(the, p, 0);
	else
		parserOpenTagEnd(the, p);
}

// Parser.onattribname
static void parserAttribName(xsMachine *the, HTMLParser p, int32_t start, int32_t end)
{
	htmlSlice(the, p, &xsVar(vAttribName), start, end, p->flags & kLowerCaseAttributeNames);
}

// Parser.onattribdata
static void parserAttribData(xsMachine *the, HTMLParser p, int32_t start, int32_t end)
{
	accumulatorSlice(the, p, &p->value, start, end);
}

// Parser.onattribentity
static void parserAttribEntity(xsMachine *the, HTMLParser p, uint32_t c)
{
	accumulatorCodePoint(the, p, &p->value, c);
}

// Parser.onattribend: attribs is a new object, so it has an own property only for a name defined earlier in this tag
static void parserAttribEnd(xsMachine *the, HTMLParser p)
{
	if (p->hasAttribs) {
		uint32_t hash = htmlHash(xsmcToString(xsVar(vAttribName)));
		int32_t i;
		for (i = 0; i < p->attribCount; i++) {
			if (p->attribHashes[i] == hash) {
				xsmcGetIndex(xsVar(vArg0), xsVar(vAttribNames), i);
				if (!c_strcmp(xsmcToString(xsVar(vArg0)), xsmcToString(xsVar(vAttribName))))
					break;
			}
		}
		if (i == p->attribCount) {
			accumulatorString(the, p, &p->value, &xsVar(vArg1));
			xsDefineAt(xsVar(vAttribs), xsVar(vAttribName), xsVar(vArg1), xsDefault);	// define, as Node-RED's parse5 adapter does with Object.create(null): a set calls the __proto__ setter, and throws for names inherited read-only from a frozen Object.prototype
			p->attribHashes = htmlGrow(the, p->attribHashes, &p->attribSize, p->attribCount + 1, sizeof(uint32_t));
			p->attribHashes[p->attribCount] = hash;
			xsmcSetIndex(xsVar(vAttribNames), p->attribCount, xsVar(vAttribName));
			p->attribCount += 1;
		}
	}
	p->value.mode = kAccumulatorEmpty;
	p->value.length = 0;
}

// the code point at s, for checking \s
static uint32_t htmlDecode(const uint8_t *s, int32_t length, int32_t *size)
{
	uint8_t c = s[0];
	if ((c >= 0xF0) && (length >= 4)) {
		*size = 4;
		return ((uint32_t)(c & 0x07) << 18) | ((uint32_t)(s[1] & 0x3F) << 12) | ((uint32_t)(s[2] & 0x3F) << 6) | (s[3] & 0x3F);
	}
	if ((c >= 0xE0) && (length >= 3)) {
		*size = 3;
		return ((uint32_t)(c & 0x0F) << 12) | ((uint32_t)(s[1] & 0x3F) << 6) | (s[2] & 0x3F);
	}
	if ((c >= 0xC0) && (length >= 2)) {
		*size = 2;
		return ((uint32_t)(c & 0x1F) << 6) | (s[1] & 0x3F);
	}
	*size = 1;
	return c;
}

// RegExp \s
static int htmlIsSpace(uint32_t c)
{
	return ((0x09 <= c) && (c <= 0x0D)) || (c == 0x20) || (c == 0xA0) || (c == 0x1680) || ((0x2000 <= c) && (c <= 0x200A))
		|| (c == 0x2028) || (c == 0x2029) || (c == 0x202F) || (c == 0x205F) || (c == 0x3000) || (c == 0xFEFF);
}

// Parser.ondeclaration and Parser.onprocessinginstruction, with Parser.getInstructionName
static void parserInstruction(xsMachine *the, HTMLParser p, int32_t start, int32_t end, char prefix)
{
	int32_t length = (end > start) ? end - start : 0, nameLength = 0, i;
	const uint8_t *src;
	char *dst;
	int nonASCII = 0, lower = p->flags & kLowerCaseTags;
	if (!mxHas(p, vOnProcessingInstruction))
		return;
	// value.search(/\s|\//)
	src = mxSource() + start;
	while (nameLength < length) {
		int32_t size;
		uint32_t c = htmlDecode(src + nameLength, length - nameLength, &size);
		if ((c == '/') || htmlIsSpace(c))
			break;
		nameLength += size;
	}
	xsmcSetStringBuffer(xsVar(vArg0), NULL, nameLength + 1);
	dst = xsmcToString(xsVar(vArg0));
	src = mxSource() + start;
	dst[0] = prefix;
	for (i = 0; i < nameLength; i++) {
		uint8_t c = src[i];
		if (lower && ('A' <= c) && (c <= 'Z'))
			c |= 0x20;
		else if (c & 0x80)
			nonASCII = 1;
		dst[i + 1] = (char)c;
	}
	if (lower && nonASCII)
		xsmcCall(xsVar(vArg0), xsVar(vArg0), xsID_toLowerCase, NULL);
	xsmcSetStringBuffer(xsVar(vArg1), NULL, htmlCopyLength(p, mxSource(), start, start + length) + 1);
	dst = xsmcToString(xsVar(vArg1));
	dst[0] = prefix;
	htmlCopy(p, dst + 1, mxSource(), start, start + length);
	handlerCall2(the, p, vOnProcessingInstruction, vArg0, vArg1);
}

// Parser.oncomment, with the end less the offset
static void parserComment(xsMachine *the, HTMLParser p, int32_t start, int32_t end)
{
	if (mxHas(p, vOnComment)) {
		htmlSlice(the, p, &xsVar(vArg0), start, end, 0);
		handlerCall1(the, p, vOnComment, vArg0);
	}
	if (mxHas(p, vOnCommentEnd))
		handlerCall0(the, p, vOnCommentEnd);
}

// Parser.oncdata, with the end less the offset
static void parserCDATA(xsMachine *the, HTMLParser p, int32_t start, int32_t end)
{
	if (!p->htmlMode || (p->flags & kRecognizeCDATA)) {
		if (mxHas(p, vOnCDATAStart))
			handlerCall0(the, p, vOnCDATAStart);
		if (mxHas(p, vOnText)) {
			htmlSlice(the, p, &xsVar(vArg0), start, end, 0);
			handlerCall1(the, p, vOnText, vArg0);
		}
		if (mxHas(p, vOnCDATAEnd))
			handlerCall0(the, p, vOnCDATAEnd);
	}
	else {
		if (mxHas(p, vOnComment)) {
			int32_t length = (end > start) ? htmlCopyLength(p, mxSource(), start, end) : 0;
			char *dst;
			xsmcSetStringBuffer(xsVar(vArg0), NULL, length + 9);
			dst = xsmcToString(xsVar(vArg0));
			c_memcpy(dst, "[CDATA[", 7);
			if (length)
				htmlCopy(p, dst + 7, mxSource(), start, end);
			c_memcpy(dst + 7 + length, "]]", 2);
			handlerCall1(the, p, vOnComment, vArg0);
		}
		if (mxHas(p, vOnCommentEnd))
			handlerCall0(the, p, vOnCommentEnd);
	}
}

// Parser.onend
static void parserEnd(xsMachine *the, HTMLParser p)
{
	handlerFlush(the, p);
	if (mxHas(p, vOnCloseTag)) {
		int32_t index;
		for (index = p->stackCount - 1; index >= 0; index--) {
			xsmcGetIndex(xsVar(vArg0), xsVar(vStack), index);
			handlerCloseTag(the, p, vArg0, 1);
		}
	}
	if (mxHas(p, vOnEnd))
		handlerCall0(the, p, vOnEnd);
}

/*
	EntityDecoder
*/

static const uint16_t *decoderTree(xsMachine *the)
{
	void *data;
	xsUnsignedValue count;
	xsmcGetBufferReadable(xsArg(3), &data, &count);
	return (const uint16_t *)data;
}

static const uint16_t gDecodeMap[32] = {		// decodeMap for 128..159; 0 for none
	8364, 0, 8218, 402, 8222, 8230, 8224, 8225, 710, 8240, 352, 8249, 338, 0, 381, 0,
	0, 8216, 8217, 8220, 8221, 8226, 8211, 8212, 732, 8482, 353, 8250, 339, 0, 382, 376
};

static uint32_t replaceCodePoint(uint32_t codePoint)
{
	if (((codePoint >= 0xD800) && (codePoint <= 0xDFFF)) || (codePoint > 0x10FFFF))
		return 0xFFFD;
	if (codePoint == 0)
		return 0xFFFD;
	if ((128 <= codePoint) && (codePoint <= 159) && gDecodeMap[codePoint - 128])
		return gDecodeMap[codePoint - 128];
	return codePoint;
}

// Tokenizer.emitCodePoint
static void tokenizerEmitCodePoint(xsMachine *the, HTMLParser p, uint32_t cp, int32_t consumed)
{
	if ((p->baseState != Text) && (p->baseState != InSpecialTag)) {
		if (p->sectionStart < p->entityStart)
			parserAttribData(the, p, p->sectionStart, p->entityStart);
		p->sectionStart = p->entityStart + consumed;
		p->index = p->sectionStart - 1;
		parserAttribEntity(the, p, cp);
	}
	else {
		if (p->sectionStart < p->entityStart)
			parserText(the, p, p->sectionStart, p->entityStart);
		p->sectionStart = p->entityStart + consumed;
		p->index = p->sectionStart - 1;
		parserTextEntity(the, p, cp);
	}
}

static void decoderStartEntity(HTMLParser p, uint8_t decodeMode)
{
	p->decodeMode = decodeMode;
	p->decoderState = EntityStart;
	p->result = 0;
	p->treeIndex = 0;
	p->excess = 1;
	p->consumed = 1;
	p->runConsumed = 0;
}

static int32_t decoderEmitNumericEntity(xsMachine *the, HTMLParser p, uint8_t lastCp, int32_t expectedLength)
{
	// Ensure we consumed at least one digit.
	if (p->consumed <= expectedLength)
		return 0;
	// Figure out if this is a legit end of the entity
	if (lastCp == ';')
		p->consumed += 1;
	else if (p->decodeMode == Strict)
		return 0;
	tokenizerEmitCodePoint(the, p, replaceCodePoint((uint32_t)p->result), p->consumed);
	return p->consumed;
}

static int isNumber(uint8_t c)
{
	return ('0' <= c) && (c <= '9');
}

static int isHexadecimalCharacter(uint8_t c)
{
	return (('A' <= c) && (c <= 'F')) || (('a' <= c) && (c <= 'f'));
}

static int isAsciiAlphaNumeric(uint8_t c)
{
	return (('A' <= c) && (c <= 'Z')) || (('a' <= c) && (c <= 'z')) || isNumber(c);
}

// the value only grows, so saturating above 0x10FFFF keeps replaceCodePoint's result
#define mxSaturate(X) (((X) > 0x10FFFF) ? 0x110000 : (X))

static int32_t decoderStateNumericHex(xsMachine *the, HTMLParser p, int32_t offset)
{
	const uint8_t *input = mxSource();
	while (offset < p->length) {
		uint8_t c = input[offset];
		if (isNumber(c) || isHexadecimalCharacter(c)) {
			int32_t digit = (c <= '9') ? c - '0' : (c | 0x20) - 'a' + 10;
			p->result = mxSaturate(p->result * 16 + digit);
			p->consumed++;
			offset++;
		}
		else
			return decoderEmitNumericEntity(the, p, c, 3);
	}
	return -1;
}

static int32_t decoderStateNumericDecimal(xsMachine *the, HTMLParser p, int32_t offset)
{
	const uint8_t *input = mxSource();
	while (offset < p->length) {
		uint8_t c = input[offset];
		if (isNumber(c)) {
			p->result = mxSaturate(p->result * 10 + (c - '0'));
			p->consumed++;
			offset++;
		}
		else
			return decoderEmitNumericEntity(the, p, c, 2);
	}
	return -1;
}

static int32_t decoderStateNumericStart(xsMachine *the, HTMLParser p, int32_t offset)
{
	if (offset >= p->length)
		return -1;
	if ((mxSource()[offset] | 0x20) == 'x') {
		p->decoderState = NumericHex;
		p->consumed += 1;
		return decoderStateNumericHex(the, p, offset + 1);
	}
	p->decoderState = NumericDecimal;
	return decoderStateNumericDecimal(the, p, offset);
}

static int32_t decoderEmitNamedEntityData(xsMachine *the, HTMLParser p, const uint16_t *tree, int32_t result, int32_t valueLength, int32_t consumed)
{
	uint32_t first = (valueLength == 1) ? (tree[result] & ~(VALUE_LENGTH | FLAG13)) : tree[result + 1];
	if (valueLength == 3) {
		uint32_t second = tree[result + 2];
		if ((0xD800 <= first) && (first <= 0xDBFF) && (0xDC00 <= second) && (second <= 0xDFFF))
			tokenizerEmitCodePoint(the, p, 0x10000 + ((first - 0xD800) << 10) + (second - 0xDC00), consumed);
		else {
			tokenizerEmitCodePoint(the, p, first, consumed);
			tokenizerEmitCodePoint(the, p, second, consumed);
		}
	}
	else
		tokenizerEmitCodePoint(the, p, first, consumed);
	return consumed;
}

static int32_t decoderEmitNotTerminatedNamedEntity(xsMachine *the, HTMLParser p, const uint16_t *tree)
{
	int32_t valueLength = (tree[p->result] & VALUE_LENGTH) >> 14;
	decoderEmitNamedEntityData(the, p, tree, p->result, valueLength, p->consumed);
	return p->consumed;
}

static int32_t determineBranch(const uint16_t *tree, uint16_t current, int32_t nodeIndex, uint8_t c)
{
	int32_t branchCount = (current & BRANCH_LENGTH) >> 7;
	int32_t jumpOffset = current & JUMP_TABLE;
	int32_t packedKeySlots, lo, hi;
	// Case 1: Single branch encoded in jump offset
	if (branchCount == 0)
		return ((jumpOffset != 0) && (c == jumpOffset)) ? nodeIndex : -1;
	// Case 2: Multiple branches encoded in jump table
	if (jumpOffset) {
		int32_t value = c - jumpOffset;
		return ((value < 0) || (value >= branchCount)) ? -1 : (int32_t)tree[nodeIndex + value] - 1;
	}
	// Case 3: Multiple branches encoded in packed dictionary (two keys per uint16)
	packedKeySlots = (branchCount + 1) >> 1;
	lo = 0;
	hi = branchCount - 1;
	while (lo <= hi) {
		int32_t mid = (lo + hi) >> 1;
		int32_t slot = mid >> 1;
		uint16_t packed = tree[nodeIndex + slot];
		int32_t midKey = (packed >> ((mid & 1) * 8)) & 0xFF;
		if (midKey < c)
			lo = mid + 1;
		else if (midKey > c)
			hi = mid - 1;
		else
			return tree[nodeIndex + packedKeySlots + mid];
	}
	return -1;
}

static int32_t decoderStateNamedEntity(xsMachine *the, HTMLParser p, int32_t offset)
{
	const uint8_t *input = mxSource();
	const uint16_t *tree = decoderTree(the);
	uint16_t current = tree[p->treeIndex];
	// The length is the number of bytes of the value, including the current byte.
	int32_t valueLength = (current & VALUE_LENGTH) >> 14;
	while (offset < p->length) {
		uint8_t c;
		// Handle compact runs (possibly inline): valueLength == 0 and SEMI_REQUIRED bit set.
		if ((valueLength == 0) && (current & FLAG13)) {
			int32_t runLength = (current & BRANCH_LENGTH) >> 7;
			// If we are starting a run, check the first char.
			if (p->runConsumed == 0) {
				uint8_t firstChar = current & JUMP_TABLE;
				if (input[offset] != firstChar)
					return (p->result == 0) ? 0 : decoderEmitNotTerminatedNamedEntity(the, p, tree);
				offset++;
				p->excess++;
				p->runConsumed++;
			}
			// Check remaining characters in the run.
			while (p->runConsumed < runLength) {
				int32_t charIndexInPacked;
				uint16_t packedWord;
				uint8_t expectedChar;
				if (offset >= p->length)
					return -1;
				charIndexInPacked = p->runConsumed - 1;
				packedWord = tree[p->treeIndex + 1 + (charIndexInPacked >> 1)];
				expectedChar = ((charIndexInPacked % 2) == 0) ? (packedWord & 0xFF) : ((packedWord >> 8) & 0xFF);
				if (input[offset] != expectedChar) {
					p->runConsumed = 0;
					return (p->result == 0) ? 0 : decoderEmitNotTerminatedNamedEntity(the, p, tree);
				}
				offset++;
				p->excess++;
				p->runConsumed++;
			}
			p->runConsumed = 0;
			p->treeIndex += 1 + (runLength >> 1);
			current = tree[p->treeIndex];
			valueLength = (current & VALUE_LENGTH) >> 14;
		}
		if (offset >= p->length)
			break;
		c = input[offset];
		/*
		 * Implicit semicolon handling for nodes that require a semicolon but
		 * don't have an explicit ';' branch stored in the trie. If we have
		 * a value on the current node, it requires a semicolon, and the
		 * current input character is a semicolon, emit the entity using the
		 * current node (without descending further).
		 */
		if ((c == ';') && (valueLength != 0) && (current & FLAG13))
			return decoderEmitNamedEntityData(the, p, tree, p->treeIndex, valueLength, p->consumed + p->excess);
		p->treeIndex = determineBranch(tree, current, p->treeIndex + ((valueLength > 1) ? valueLength : 1), c);
		if (p->treeIndex < 0) {
			return ((p->result == 0) ||
					// If we are parsing an attribute
					((p->decodeMode == Attribute) &&
						// We shouldn't have consumed any characters after the entity,
						((valueLength == 0) ||
							// And there should be no invalid characters.
							(c == '=') || isAsciiAlphaNumeric(c))))
				? 0
				: decoderEmitNotTerminatedNamedEntity(the, p, tree);
		}
		current = tree[p->treeIndex];
		valueLength = (current & VALUE_LENGTH) >> 14;
		// If the branch is a value, store it and continue
		if (valueLength != 0) {
			// If the entity is terminated by a semicolon, we are done.
			if (c == ';')
				return decoderEmitNamedEntityData(the, p, tree, p->treeIndex, valueLength, p->consumed + p->excess);
			// If we encounter a non-terminated (legacy) entity while parsing strictly, then ignore it.
			if ((p->decodeMode != Strict) && !(current & FLAG13)) {
				p->result = p->treeIndex;
				p->consumed += p->excess;
				p->excess = 0;
			}
		}
		// Increment offset & excess for next iteration
		offset++;
		p->excess++;
	}
	return -1;
}

// EntityDecoder.write
static int32_t decoderWrite(xsMachine *the, HTMLParser p, int32_t offset)
{
	switch (p->decoderState) {
		case EntityStart:
			if ((offset < p->length) && (mxSource()[offset] == '#')) {
				p->decoderState = NumericStart;
				p->consumed += 1;
				return decoderStateNumericStart(the, p, offset + 1);
			}
			p->decoderState = NamedEntity;
			return decoderStateNamedEntity(the, p, offset);
		case NumericStart:
			return decoderStateNumericStart(the, p, offset);
		case NumericDecimal:
			return decoderStateNumericDecimal(the, p, offset);
		case NumericHex:
			return decoderStateNumericHex(the, p, offset);
		case NamedEntity:
			return decoderStateNamedEntity(the, p, offset);
	}
	return -1;
}

// EntityDecoder.end
static int32_t decoderEnd(xsMachine *the, HTMLParser p)
{
	switch (p->decoderState) {
		case NamedEntity:
			// Emit a named entity if we have one.
			return ((p->result != 0) && ((p->decodeMode != Attribute) || (p->result == p->treeIndex)))
				? decoderEmitNotTerminatedNamedEntity(the, p, decoderTree(the))
				: 0;
		// Otherwise, emit a numeric entity if we have one.
		case NumericDecimal:
			return decoderEmitNumericEntity(the, p, 0, 2);
		case NumericHex:
			return decoderEmitNumericEntity(the, p, 0, 3);
	}
	return 0;
}

/*
	Tokenizer
*/

static int isWhitespace(uint8_t c)
{
	return (c == ' ') || (c == '\n') || (c == '\t') || (c == '\f') || (c == '\r');
}

static int isEndOfTagSection(uint8_t c)
{
	return (c == '/') || (c == '>') || isWhitespace(c);
}

static int isASCIIAlpha(uint8_t c)
{
	return (('a' <= c) && (c <= 'z')) || (('A' <= c) && (c <= 'Z'));
}

static int fastForwardTo(xsMachine *the, HTMLParser p, uint8_t c)
{
	const uint8_t *s = mxSource();
	while (++p->index < p->length) {
		if (s[p->index] == c)
			return 1;
	}
	p->index = p->length - 1;
	return 0;
}

static int isTagStartChar(HTMLParser p, uint8_t c)
{
	return (p->flags & kXMLMode) ? !isEndOfTagSection(c) : isASCIIAlpha(c);
}

static void startSpecial(HTMLParser p, const uint8_t *sequence, int32_t length, int32_t offset)
{
	p->isSpecial = 1;
	p->currentSequence = sequence;
	p->currentSequenceLength = length;
	p->sequenceIndex = offset;
	p->state = SpecialStartSequence;
}

static void startEntity(HTMLParser p)
{
	p->baseState = p->state;
	p->state = InEntity;
	p->entityStart = p->index;
	decoderStartEntity(p, (p->flags & kXMLMode)
		? Strict
		: ((p->baseState == Text) || (p->baseState == InSpecialTag))
			? Legacy
			: Attribute);
}

static void stateText(xsMachine *the, HTMLParser p, uint8_t c)
{
	if ((c == '<') || (!(p->flags & kDecodeEntities) && fastForwardTo(the, p, '<'))) {
		if (p->index > p->sectionStart)
			parserText(the, p, p->sectionStart, p->index);
		p->state = BeforeTagName;
		p->sectionStart = p->index;
	}
	else if ((p->flags & kDecodeEntities) && (c == '&'))
		startEntity(p);
}

static void stateSpecialStartSequence(xsMachine *the, HTMLParser p, uint8_t c)
{
	int isEnd = p->sequenceIndex == p->currentSequenceLength;
	int isMatch = isEnd
		// If we are at the end of the sequence, make sure the tag name has ended
		? isEndOfTagSection(c)
		// Otherwise, do a case-insensitive comparison
		: ((c | 0x20) == p->currentSequence[p->sequenceIndex]);
	if (!isMatch)
		p->isSpecial = 0;
	else if (!isEnd) {
		p->sequenceIndex++;
		return;
	}
	p->sequenceIndex = 0;
	p->state = InTagName;
	stateInTagName(the, p, c);
}

// Look for an end tag. For <title> tags, also decode entities.
static void stateInSpecialTag(xsMachine *the, HTMLParser p, uint8_t c)
{
	if (p->sequenceIndex == p->currentSequenceLength) {
		if ((c == '>') || isWhitespace(c)) {
			int32_t endOfText = p->index - p->currentSequenceLength;
			if (p->sectionStart < endOfText)
				parserText(the, p, p->sectionStart, endOfText);
			p->isSpecial = 0;
			p->sectionStart = endOfText + 2;		// Skip over the `</`
			stateInClosingTagName(the, p, c);
			return;		// We are done; skip the rest of the function.
		}
		p->sequenceIndex = 0;
	}
	if ((c | 0x20) == p->currentSequence[p->sequenceIndex])
		p->sequenceIndex += 1;
	else if (p->sequenceIndex == 0) {
		if (p->currentSequence == gTitleEnd) {
			// We have to parse entities in <title> tags.
			if ((p->flags & kDecodeEntities) && (c == '&'))
				startEntity(p);
		}
		else if (fastForwardTo(the, p, '<')) {
			// Outside of <title> tags, we can fast-forward.
			p->sequenceIndex = 1;
		}
	}
	else {
		// If we see a `<`, set the sequence index to 1; useful for eg. `<</script>`.
		p->sequenceIndex = (c == '<') ? 1 : 0;
	}
}

static void stateCDATASequence(xsMachine *the, HTMLParser p, uint8_t c)
{
	if (c == gCdata[p->sequenceIndex]) {
		if (++p->sequenceIndex == (int32_t)sizeof(gCdata)) {
			p->state = InCommentLike;
			p->currentSequence = gCdataEnd;
			p->currentSequenceLength = sizeof(gCdataEnd);
			p->sequenceIndex = 0;
			p->sectionStart = p->index + 1;
		}
	}
	else {
		p->sequenceIndex = 0;
		p->state = InDeclaration;
		stateInDeclaration(the, p, c);		// Reconsume the character
	}
}

static void stateInCommentLike(xsMachine *the, HTMLParser p, uint8_t c)
{
	if (c == p->currentSequence[p->sequenceIndex]) {
		if (++p->sequenceIndex == p->currentSequenceLength) {
			if (p->currentSequence == gCdataEnd)
				parserCDATA(the, p, p->sectionStart, p->index - 2);
			else
				parserComment(the, p, p->sectionStart, p->index - 2);
			p->sequenceIndex = 0;
			p->sectionStart = p->index + 1;
			p->state = Text;
		}
	}
	else if (p->sequenceIndex == 0) {
		// Fast-forward to the first character of the sequence
		if (fastForwardTo(the, p, p->currentSequence[0]))
			p->sequenceIndex = 1;
	}
	else if (c != p->currentSequence[p->sequenceIndex - 1]) {
		// Allow long sequences, eg. --->, ]]]>
		p->sequenceIndex = 0;
	}
}

static void stateBeforeTagName(xsMachine *the, HTMLParser p, uint8_t c)
{
	if (c == '!') {
		p->state = BeforeDeclaration;
		p->sectionStart = p->index + 1;
	}
	else if (c == '?') {
		p->state = InProcessingInstruction;
		p->sectionStart = p->index + 1;
	}
	else if (isTagStartChar(p, c)) {
		uint8_t lower = c | 0x20;
		p->sectionStart = p->index;
		if (p->flags & kXMLMode)
			p->state = InTagName;
		else if (lower == gScriptEnd[2])
			p->state = BeforeSpecialS;
		else if ((lower == gTitleEnd[2]) || (lower == gXmpEnd[2]))
			p->state = BeforeSpecialT;
		else
			p->state = InTagName;
	}
	else if (c == '/')
		p->state = BeforeClosingTagName;
	else {
		p->state = Text;
		stateText(the, p, c);
	}
}

static void stateInTagName(xsMachine *the, HTMLParser p, uint8_t c)
{
	if (isEndOfTagSection(c)) {
		parserOpenTagName(the, p, p->sectionStart, p->index);
		p->sectionStart = -1;
		p->state = BeforeAttributeName;
		stateBeforeAttributeName(the, p, c);
	}
}

static void stateBeforeClosingTagName(xsMachine *the, HTMLParser p, uint8_t c)
{
	if (isWhitespace(c)) {
		// Ignore
	}
	else if (c == '>')
		p->state = Text;
	else {
		p->state = isTagStartChar(p, c) ? InClosingTagName : InSpecialComment;
		p->sectionStart = p->index;
	}
}

static void stateInClosingTagName(xsMachine *the, HTMLParser p, uint8_t c)
{
	if ((c == '>') || isWhitespace(c)) {
		parserCloseTag(the, p, p->sectionStart, p->index);
		p->sectionStart = -1;
		p->state = AfterClosingTagName;
		stateAfterClosingTagName(the, p, c);
	}
}

static void stateAfterClosingTagName(xsMachine *the, HTMLParser p, uint8_t c)
{
	// Skip everything until ">"
	if ((c == '>') || fastForwardTo(the, p, '>')) {
		p->state = Text;
		p->sectionStart = p->index + 1;
	}
}

static void stateBeforeAttributeName(xsMachine *the, HTMLParser p, uint8_t c)
{
	if (c == '>') {
		parserOpenTagEnd(the, p);
		if (p->isSpecial) {
			p->state = InSpecialTag;
			p->sequenceIndex = 0;
		}
		else
			p->state = Text;
		p->sectionStart = p->index + 1;
	}
	else if (c == '/')
		p->state = InSelfClosingTag;
	else if (!isWhitespace(c)) {
		p->state = InAttributeName;
		p->sectionStart = p->index;
	}
}

static void stateInSelfClosingTag(xsMachine *the, HTMLParser p, uint8_t c)
{
	if (c == '>') {
		parserSelfClosingTag(the, p);
		p->state = Text;
		p->sectionStart = p->index + 1;
		p->isSpecial = 0;		// Reset special state, in case of self-closing special tags
	}
	else if (!isWhitespace(c)) {
		p->state = BeforeAttributeName;
		stateBeforeAttributeName(the, p, c);
	}
}

static void stateInAttributeName(xsMachine *the, HTMLParser p, uint8_t c)
{
	if ((c == '=') || isEndOfTagSection(c)) {
		parserAttribName(the, p, p->sectionStart, p->index);
		p->sectionStart = p->index;
		p->state = AfterAttributeName;
		stateAfterAttributeName(the, p, c);
	}
}

static void stateAfterAttributeName(xsMachine *the, HTMLParser p, uint8_t c)
{
	if (c == '=')
		p->state = BeforeAttributeValue;
	else if ((c == '/') || (c == '>')) {
		parserAttribEnd(the, p);
		p->sectionStart = -1;
		p->state = BeforeAttributeName;
		stateBeforeAttributeName(the, p, c);
	}
	else if (!isWhitespace(c)) {
		parserAttribEnd(the, p);
		p->state = InAttributeName;
		p->sectionStart = p->index;
	}
}

static void stateBeforeAttributeValue(xsMachine *the, HTMLParser p, uint8_t c)
{
	if (c == '"') {
		p->state = InAttributeValueDq;
		p->sectionStart = p->index + 1;
	}
	else if (c == '\'') {
		p->state = InAttributeValueSq;
		p->sectionStart = p->index + 1;
	}
	else if (!isWhitespace(c)) {
		p->sectionStart = p->index;
		p->state = InAttributeValueNq;
		stateInAttributeValueNoQuotes(the, p, c);		// Reconsume token
	}
}

static void handleInAttributeValue(xsMachine *the, HTMLParser p, uint8_t c, uint8_t quote)
{
	if ((c == quote) || (!(p->flags & kDecodeEntities) && fastForwardTo(the, p, quote))) {
		parserAttribData(the, p, p->sectionStart, p->index);
		p->sectionStart = -1;
		parserAttribEnd(the, p);
		p->state = BeforeAttributeName;
	}
	else if ((p->flags & kDecodeEntities) && (c == '&'))
		startEntity(p);
}

static void stateInAttributeValueNoQuotes(xsMachine *the, HTMLParser p, uint8_t c)
{
	if (isWhitespace(c) || (c == '>')) {
		parserAttribData(the, p, p->sectionStart, p->index);
		p->sectionStart = -1;
		parserAttribEnd(the, p);
		p->state = BeforeAttributeName;
		stateBeforeAttributeName(the, p, c);
	}
	else if ((p->flags & kDecodeEntities) && (c == '&'))
		startEntity(p);
}

static void stateBeforeDeclaration(xsMachine *the, HTMLParser p, uint8_t c)
{
	if (c == '[') {
		p->state = CDATASequence;
		p->sequenceIndex = 0;
	}
	else
		p->state = (c == '-') ? BeforeComment : InDeclaration;
}

static void stateInDeclaration(xsMachine *the, HTMLParser p, uint8_t c)
{
	if ((c == '>') || fastForwardTo(the, p, '>')) {
		parserInstruction(the, p, p->sectionStart, p->index, '!');
		p->state = Text;
		p->sectionStart = p->index + 1;
	}
}

static void stateInProcessingInstruction(xsMachine *the, HTMLParser p, uint8_t c)
{
	if ((c == '>') || fastForwardTo(the, p, '>')) {
		parserInstruction(the, p, p->sectionStart, p->index, '?');
		p->state = Text;
		p->sectionStart = p->index + 1;
	}
}

static void stateBeforeComment(xsMachine *the, HTMLParser p, uint8_t c)
{
	if (c == '-') {
		p->state = InCommentLike;
		p->currentSequence = gCommentEnd;
		p->currentSequenceLength = sizeof(gCommentEnd);
		// Allow short comments (eg. <!-->)
		p->sequenceIndex = 2;
		p->sectionStart = p->index + 1;
	}
	else
		p->state = InDeclaration;
}

static void stateInSpecialComment(xsMachine *the, HTMLParser p, uint8_t c)
{
	if ((c == '>') || fastForwardTo(the, p, '>')) {
		parserComment(the, p, p->sectionStart, p->index);
		p->state = Text;
		p->sectionStart = p->index + 1;
	}
}

static void stateBeforeSpecialS(xsMachine *the, HTMLParser p, uint8_t c)
{
	uint8_t lower = c | 0x20;
	if (lower == gScriptEnd[3])
		startSpecial(p, gScriptEnd, sizeof(gScriptEnd), 4);
	else if (lower == gStyleEnd[3])
		startSpecial(p, gStyleEnd, sizeof(gStyleEnd), 4);
	else {
		p->state = InTagName;
		stateInTagName(the, p, c);		// Consume the token again
	}
}

static void stateBeforeSpecialT(xsMachine *the, HTMLParser p, uint8_t c)
{
	uint8_t lower = c | 0x20;
	if (lower == gTitleEnd[3])
		startSpecial(p, gTitleEnd, sizeof(gTitleEnd), 4);
	else if (lower == gTextareaEnd[3])
		startSpecial(p, gTextareaEnd, sizeof(gTextareaEnd), 4);
	else if (lower == gXmpEnd[3])
		startSpecial(p, gXmpEnd, sizeof(gXmpEnd), 4);
	else {
		p->state = InTagName;
		stateInTagName(the, p, c);		// Consume the token again
	}
}

static void stateInEntity(xsMachine *the, HTMLParser p)
{
	int32_t length = decoderWrite(the, p, p->index);
	// If `length` is positive, we are done with the entity.
	if (length >= 0) {
		p->state = p->baseState;
		if (length == 0)
			p->index -= 1;
	}
	else {
		if ((p->index < p->length) && (mxSource()[p->index] == '&')) {
			p->state = p->baseState;
			p->index -= 1;
			return;
		}
		// Mark buffer as consumed.
		p->index = p->length - 1;
	}
}

// Remove data that has already been consumed from the buffer.
static void cleanup(xsMachine *the, HTMLParser p)
{
	// If we are inside of text or attributes, emit what we already have.
	if (p->sectionStart != p->index) {
		if ((p->state == Text) || ((p->state == InSpecialTag) && (p->sequenceIndex == 0))) {
			parserText(the, p, p->sectionStart, p->index);
			p->sectionStart = p->index;
		}
		else if ((p->state == InAttributeValueDq) || (p->state == InAttributeValueSq) || (p->state == InAttributeValueNq)) {
			parserAttribData(the, p, p->sectionStart, p->index);
			p->sectionStart = p->index;
		}
	}
}

static void parse(xsMachine *the, HTMLParser p)
{
	while (p->index < p->length) {
		uint8_t c = mxSource()[p->index];
		switch (p->state) {
			case Text:							stateText(the, p, c); break;
			case SpecialStartSequence:			stateSpecialStartSequence(the, p, c); break;
			case InSpecialTag:					stateInSpecialTag(the, p, c); break;
			case CDATASequence:					stateCDATASequence(the, p, c); break;
			case InAttributeValueDq:			handleInAttributeValue(the, p, c, '"'); break;
			case InAttributeName:				stateInAttributeName(the, p, c); break;
			case InCommentLike:					stateInCommentLike(the, p, c); break;
			case InSpecialComment:				stateInSpecialComment(the, p, c); break;
			case BeforeAttributeName:			stateBeforeAttributeName(the, p, c); break;
			case InTagName:						stateInTagName(the, p, c); break;
			case InClosingTagName:				stateInClosingTagName(the, p, c); break;
			case BeforeTagName:					stateBeforeTagName(the, p, c); break;
			case AfterAttributeName:			stateAfterAttributeName(the, p, c); break;
			case InAttributeValueSq:			handleInAttributeValue(the, p, c, '\''); break;
			case BeforeAttributeValue:			stateBeforeAttributeValue(the, p, c); break;
			case BeforeClosingTagName:			stateBeforeClosingTagName(the, p, c); break;
			case AfterClosingTagName:			stateAfterClosingTagName(the, p, c); break;
			case BeforeSpecialS:				stateBeforeSpecialS(the, p, c); break;
			case BeforeSpecialT:				stateBeforeSpecialT(the, p, c); break;
			case InAttributeValueNq:			stateInAttributeValueNoQuotes(the, p, c); break;
			case InSelfClosingTag:				stateInSelfClosingTag(the, p, c); break;
			case InDeclaration:					stateInDeclaration(the, p, c); break;
			case BeforeDeclaration:				stateBeforeDeclaration(the, p, c); break;
			case BeforeComment:					stateBeforeComment(the, p, c); break;
			case InProcessingInstruction:		stateInProcessingInstruction(the, p, c); break;
			case InEntity:						stateInEntity(the, p); break;
		}
		p->index++;
	}
	cleanup(the, p);
}

// trailing text: JavaScript's slice(-1, end) is the last UTF-16 code unit
static void trailingText(xsMachine *the, HTMLParser p, int32_t start, int32_t end)
{
	if (start < 0) {
		const uint8_t *s = mxSource();
		int32_t last = end - 1;
		uint32_t c;
		int32_t size;
		if (end <= 0)
			return;
		while ((last > 0) && ((s[last] & 0xC0) == 0x80))
			last--;
		c = htmlDecode(s + last, end - last, &size);
		if (c >= 0x10000)
			parserTextEntity(the, p, 0xDC00 + ((c - 0x10000) & 0x3FF));		// the low surrogate
		else
			parserText(the, p, last, end);
		return;
	}
	parserText(the, p, start, end);
}

// Handle any trailing data.
static void handleTrailingData(xsMachine *the, HTMLParser p)
{
	int32_t endIndex = p->length;
	// If there is no remaining data, we are done.
	if (p->sectionStart >= endIndex)
		return;
	if (p->state == InCommentLike) {
		if (p->currentSequence == gCdataEnd)
			parserCDATA(the, p, p->sectionStart, endIndex);
		else
			parserComment(the, p, p->sectionStart, endIndex);
	}
	else if ((p->state == InTagName) ||
			(p->state == BeforeAttributeName) ||
			(p->state == BeforeAttributeValue) ||
			(p->state == AfterAttributeName) ||
			(p->state == InAttributeName) ||
			(p->state == InAttributeValueSq) ||
			(p->state == InAttributeValueDq) ||
			(p->state == InAttributeValueNq) ||
			(p->state == InClosingTagName)) {
		/*
		 * If we are currently in an opening or closing tag, us not calling the
		 * respective callback signals that the tag should be ignored.
		 */
	}
	else
		trailingText(the, p, p->sectionStart, endIndex);
}

static void finish(xsMachine *the, HTMLParser p)
{
	if (p->state == InEntity) {
		decoderEnd(the, p);
		p->state = p->baseState;
	}
	handleTrailingData(the, p);
	parserEnd(the, p);
}

static const xsIdentifier gHandlerIDs[kHandlerCount] = {
	xsID_ontext, xsID_onopentag, xsID_onclosetag, xsID_oncomment, xsID_oncommentend,
	xsID_oncdatastart, xsID_oncdataend, xsID_onprocessinginstruction, xsID_onend
};

static void htmlFree(HTMLParser p)
{
	c_free(p->stack);
	c_free(p->foreignContext);
	c_free(p->attribHashes);
	c_free(p->scratch);
	c_free(p->text.buffer);
	c_free(p->value.buffer);
}

// parse(string, handler, flags, decodeTree): Parser.end(string), for a Parser with a single string
void xs_htmlparser_parse(xsMachine *the)
{
	HTMLParserRecord record;
	HTMLParser p = &record;
	int i;

	c_memset(p, 0, sizeof(record));
	xsmcVars(vCount);
	p->flags = (uint8_t)xsmcToInteger(xsArg(2));
	p->htmlMode = !(p->flags & kXMLMode);
	p->length = (int32_t)c_strlen(xsmcToString(xsArg(0)));
	if ((p->flags & kNormalizeNewlines) && !c_strchr(xsmcToString(xsArg(0)), '\r'))
		p->flags &= ~kNormalizeNewlines;		// nothing to normalize: copies are memcpy
	p->state = Text;
	p->baseState = Text;
	p->decodeMode = Strict;
	for (i = 0; i < kHandlerCount; i++) {
		xsmcGet(xsVar(i), xsArg(1), gHandlerIDs[i]);
		if ((xsmcTypeOf(xsVar(i)) != xsUndefinedType) && (xsmcTypeOf(xsVar(i)) != xsNullType))
			p->handlers |= 1 << i;
	}
	xsmcSetNewArray(xsVar(vStack), 0);
	xsmcSetNewArray(xsVar(vAttribNames), 0);
	xsmcSetString(xsVar(vTagName), "");
	p->tag.hash = htmlHash("");
	xsTry {
		parserPushForeignContext(the, p, !p->htmlMode);
		parse(the, p);
		finish(the, p);
	}
	xsCatch {
		htmlFree(p);
		xsThrow(xsException);
	}
	htmlFree(p);
}
