"""Windows başlatıcısı için yerel sunucu."""
import os
import socket
import threading
import webbrowser

import uvicorn


if __name__ == "__main__":
    with socket.socket() as sock:
        try:
            sock.bind(("127.0.0.1", 8017))
        except OSError:
            sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    url = f"http://127.0.0.1:{port}/"
    print(url)
    if not os.getenv("BUTCEM_NO_BROWSER"):
        threading.Timer(2, webbrowser.open, args=[url]).start()
    uvicorn.run("app.main:app", host="127.0.0.1", port=port)


