FROM python:3.12-slim

WORKDIR /app
COPY . .

RUN python backend/database/init_db.py

ENV HOST=0.0.0.0
ENV PORT=8080
EXPOSE 8080

CMD ["python", "backend/server.py"]
