import socket
import sys

HOST = '127.0.0.1'
PORT = 5000

CLIENT_MENU = """
==================================================
          ETIS FAQ - QUESTIONS YOU CAN ASK
==================================================
  1. What is the name of the student?
  2. What is the roll no?
  3. What semester can register?
  4. What is date sheet?
  5. Exit
==================================================
Type a number (1-5) or ask any question above:
"""

s = None
for res in socket.getaddrinfo(HOST, PORT, socket.AF_UNSPEC, socket.SOCK_STREAM):
    af, socktype, proto, canonname, sa = res
    try:
        s = socket.socket(af, socktype, proto)
    except OSError:
        s = None
        continue
    try:
        s.connect(sa)
    except OSError:
        s.close()
        s = None
        continue
    break

if s is None:
    print('could not open socket')
    sys.exit(1)

with s:
    print(CLIENT_MENU)
    while True:
        question = input("Ask a question: ")
        if not question.strip():
            continue
        s.sendall(question.encode('utf-8'))
        data = s.recv(1024)
        print("Server:", data.decode('utf-8'), "\n")
        if question.strip().lower() in ("5", "exit"):
            break