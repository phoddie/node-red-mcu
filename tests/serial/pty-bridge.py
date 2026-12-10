# A null-modem cable between two pseudo-terminals, like `socat pty,link=A pty,link=B`.
#	usage: python3 pty-bridge.py <link a> <link b>
# Creates two ptys, links their device paths at <link a> and <link b>, and copies bytes between them until killed.
# BRIDGE_LOG=<file> logs what it copies, with times.
import os, sys, select, signal, time, tty

links = sys.argv[1:3]
masters, slaves = [], []
for link in links:
	master, slave = os.openpty()
	tty.setraw(slave)		# the serial port that opens it sets its own modes; raw until then
	masters.append(master)
	slaves.append(slave)		# held open, so reading the master does not fail while nothing has the device open
	if os.path.lexists(link):
		os.unlink(link)
	os.symlink(os.ttyname(slave), link)

def stop(*args):
	for link in links:
		if os.path.lexists(link):
			os.unlink(link)
	sys.exit(0)
signal.signal(signal.SIGTERM, stop)
signal.signal(signal.SIGINT, stop)

print("bridge", " ".join(f"{link} -> {os.ttyname(s)}" for link, s in zip(links, slaves)), flush=True)
other = {masters[0]: masters[1], masters[1]: masters[0]}
log = open(os.environ["BRIDGE_LOG"], "w") if os.environ.get("BRIDGE_LOG") else None
while True:
	readable, _, _ = select.select(masters, [], [])
	for m in readable:
		data = os.read(m, 4096)
		if data:
			os.write(other[m], data)
			if log:
				log.write(f"{time.monotonic():.3f} {'a>b' if m == masters[0] else 'b>a'} {data!r}\n")
				log.flush()
