from sqlalchemy import create_engine, text

# XAMPP MariaDB connection
DATABASE_URL = "mysql+pymysql://root:@127.0.0.1:3306/papertrail"

engine = create_engine(DATABASE_URL)

def test_connection():
    with engine.connect() as connection:
        result = connection.execute(text("SELECT VERSION()"))
        return result.fetchone()[0]
