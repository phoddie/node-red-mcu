#!/bin/sh
# Generates the TEST-ONLY certificate authority, server, and client certificates used by the Node-RED MCU test server.
# The private keys are committed on purpose: they protect nothing. Never use them for anything else.
#
# The server certificate is for localhost, 127.0.0.1, and the fixed name nrmcu-test.local. Local runs connect to
# localhost. A device connecting by the host's LAN address can set the tls-config "Server Name" to nrmcu-test.local
# (Node-RED's own HTTP Request rejects Server Name, so the desktop reference runs use localhost).
# wrongname.pem is valid but only for other.nrmcu-test.local, to test name mismatches.

set -e
cd "$(dirname "$0")"
mkdir -p certs
cd certs

DAYS=7300		# 20 years
NAME=nrmcu-test.local

# certificate authority
openssl genpkey -quiet -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out ca.key
openssl req -x509 -new -key ca.key -sha256 -days $DAYS -subj "/O=Node-RED MCU Edition/CN=Node-RED MCU Test CA (test only)" \
	-addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign,cRLSign" \
	-addext "subjectKeyIdentifier=hash" -out ca.pem

cat > server.ext <<EOF
basicConstraints=CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
subjectAltName=DNS:$NAME,DNS:localhost,DNS:jphair2026.local,IP:127.0.0.1
subjectKeyIdentifier=hash
authorityKeyIdentifier=keyid
EOF

# server: valid, and expired (same key)
openssl genpkey -quiet -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out server.key
openssl req -new -key server.key -subj "/O=Node-RED MCU Edition/CN=$NAME" -out server.csr
openssl x509 -req -in server.csr -CA ca.pem -CAkey ca.key -sha256 -days $DAYS -extfile server.ext -out server.pem
openssl x509 -req -in server.csr -CA ca.pem -CAkey ca.key -sha256 -not_before 20200101000000Z -not_after 20210101000000Z \
	-extfile server.ext -out expired.pem
sed "s/^subjectAltName=.*/subjectAltName=DNS:other.$NAME/" server.ext > wrongname.ext
openssl x509 -req -in server.csr -CA ca.pem -CAkey ca.key -sha256 -days $DAYS -extfile wrongname.ext -out wrongname.pem

# client
cat > client.ext <<EOF
basicConstraints=CA:FALSE
keyUsage=critical,digitalSignature
extendedKeyUsage=clientAuth
subjectKeyIdentifier=hash
authorityKeyIdentifier=keyid
EOF
openssl genpkey -quiet -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out client.key
openssl req -new -key client.key -subj "/O=Node-RED MCU Edition/CN=nrmcu-test-client" -out client.csr
openssl x509 -req -in client.csr -CA ca.pem -CAkey ca.key -sha256 -days $DAYS -extfile client.ext -out client.pem

rm -f server.csr client.csr server.ext wrongname.ext client.ext ca.srl
echo "certificates written to $(pwd)"
