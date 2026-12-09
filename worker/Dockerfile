FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt && useradd -r -u 10001 kivorabot
COPY main.py ./
COPY kivorabot ./kivorabot
USER kivorabot
# Scheduler loop. Use `python main.py --once` for a single pass (cron / manual).
CMD ["python", "main.py"]
