"""KivoraBot worker entrypoint. `python main.py` runs the scheduler loop; `python main.py --once` runs one pass and exits."""
import argparse
import logging
import signal
import threading
import time

from kivorabot import config, db
from kivorabot.crawler import Crawler

STOP = threading.Event()


def main():
    ap = argparse.ArgumentParser(description="KivoraBot crawler worker (reads DATABASE_URL)")
    ap.add_argument("--once", action="store_true", help="run a single pass and exit (default: loop)")
    ap.add_argument("--domain", help="only this allowlisted domain")
    ap.add_argument("--force", action="store_true", help="ignore schedule_hours for the selected active domains")
    ap.add_argument("--max-seconds", type=int, help="stop a pass after this many seconds (jobs stay queued)")
    a = ap.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    for s in (signal.SIGTERM, signal.SIGINT):
        signal.signal(s, lambda *_: STOP.set())
    conn = db.connect()
    while True:
        try:
            Crawler(conn, stop=STOP.is_set, max_seconds=a.max_seconds).run_once(a.domain, a.force)
        except Exception:
            logging.exception("pass failed")
            if a.once:
                raise SystemExit(1)
            try:
                conn.close()
            except Exception:
                pass
            time.sleep(30)
            if not STOP.is_set():
                conn = db.connect()
        if a.once or STOP.is_set():
            break
        STOP.wait(config.TICK_SECONDS)
        if STOP.is_set():
            break


if __name__ == "__main__":
    main()
