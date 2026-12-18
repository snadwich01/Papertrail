import os
import certifi
from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.engine import URL

load_dotenv()

# Distinguish local XAMPP from cloud TiDB.
DB_HOST = os.getenv("DB_HOST", "127.0.0.1")
IS_LOCAL = DB_HOST in ("127.0.0.1", "localhost", "::1")
if os.getenv("RENDER") and IS_LOCAL:
    raise RuntimeError("A cloud database host is required on Render")

DATABASE_URL = URL.create(
    "mysql+pymysql",
    username=os.getenv("DB_USER", "root") if IS_LOCAL else os.environ["DB_USER"],
    password=os.getenv("DB_PASSWORD", "") if IS_LOCAL else os.environ["DB_PASSWORD"],
    host=DB_HOST,
    port=int(os.getenv("DB_PORT", "3306" if IS_LOCAL else "4000")),
    database=os.getenv("DB_NAME", "papertrail"),
)

# Require verified TLS only for cloud connections.
if IS_LOCAL:
    engine = create_engine(DATABASE_URL, pool_pre_ping=True, pool_recycle=300)
else:
    engine = create_engine(
        DATABASE_URL,
        connect_args={"ssl_ca": certifi.where(), "ssl_verify_cert": True,
                      "ssl_verify_identity": True, "connect_timeout": 10},
        pool_pre_ping=True,
        pool_recycle=300,
    )


def test_connection():
    with engine.connect() as connection:
        result = connection.execute(text("SELECT VERSION()"))
        return result.fetchone()[0]
