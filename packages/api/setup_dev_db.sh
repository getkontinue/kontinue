psql postgres <<EOF
CREATE DATABASE kontinue;
CREATE USER kontinue;
GRANT ALL PRIVILEGES ON DATABASE kontinue TO kontinue;
ALTER DATABASE kontinue OWNER TO kontinue;
EOF
