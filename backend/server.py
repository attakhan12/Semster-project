import socket
import sys

# Change HOST from 0.0.0.0 to 127.0.0.1 to allow only local connections;
# change PORT to use another TCP port (main.py's socket query must use the same port).
HOST = '0.0.0.0'
PORT = 5000

# Change an answer string to change the response for that FAQ key.
FAQ_ANSWERS = {
    "name": "Student Name: Ali Ahmed",
    "roll": "Roll No: SE-2023-045",
    "semester": "Eligible Semesters: Semesters 1 to 8 can register.",
    "datesheet": "Date Sheet: Mid Term starts Dec 14, 2026 at 09:00 AM.",
}

def get_faq_answer(question: str) -> str:
    # Change/add conditions here to recognize different question text or menu numbers.
    # Their matching FAQ_ANSWERS key determines the returned response.
    q = question.strip().lower()
    if q == "1" or "name" in q:
        return FAQ_ANSWERS["name"]
    elif q == "2" or "roll" in q:
        return FAQ_ANSWERS["roll"]
    elif q == "3" or "semester" in q or "register" in q:
        return FAQ_ANSWERS["semester"]
    elif q == "4" or "date sheet" in q or "datesheet" in q:
        return FAQ_ANSWERS["datesheet"]
    elif q == "5" or q == "exit":
        return "Goodbye!"
    else:
        return "Sorry, I don't know that. Ask about: name, roll no, semester, or date sheet."

def start_server():
    # Change listen(1) to a larger backlog to allow more queued connections.
    # Changing the receive size (1024) affects how much one TCP message can contain.
    s = None
    for res in socket.getaddrinfo(HOST, PORT, socket.AF_UNSPEC,
                                  socket.SOCK_STREAM, 0, socket.AI_PASSIVE):
        af, socktype, proto, canonname, sa = res
        try:
            s = socket.socket(af, socktype, proto)
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        except OSError:
            s = None
            continue
        try:
            s.bind(sa)
            s.listen(1)
        except OSError:
            s.close()
            s = None
            continue
        break

    if s is None:
        print('could not open socket')
        sys.exit(1)

    print(f"FAQ Server listening on port {PORT}...")
    while True:
        conn, addr = s.accept()
        with conn:
            print('Connected by', addr)
            while True:
                data = conn.recv(1024)
                if not data:
                    break
                question = data.decode('utf-8')
                reply = get_faq_answer(question)
                conn.sendall(reply.encode('utf-8'))
                # Change "5"/"exit" here to change which question closes the TCP session.
                if question.strip().lower() in ("5", "exit"):
                    break

if __name__ == '__main__':
    start_server()