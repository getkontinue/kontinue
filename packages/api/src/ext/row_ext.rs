use tokio_postgres::Row;

pub trait RowExt {
    fn get_int(&self, col: &str) -> Result<i32, tokio_postgres::error::Error>;
    fn get_string(&self, col: &str) -> Result<String, tokio_postgres::error::Error>;
    fn get_bool(&self, col: &str) -> Result<bool, tokio_postgres::error::Error>;
    fn get_uuid(&self, col: &str) -> Result<uuid::Uuid, tokio_postgres::error::Error>;

    fn optional_int(&self, col: &str) -> Result<Option<i32>, tokio_postgres::error::Error>;
    fn optional_string(&self, col: &str) -> Result<Option<String>, tokio_postgres::error::Error>;
    fn optional_bool(&self, col: &str) -> Result<Option<bool>, tokio_postgres::error::Error>;
    fn optional_uuid(&self, col: &str) -> Result<Option<uuid::Uuid>, tokio_postgres::error::Error>;
}

impl RowExt for Row {
    fn get_int(&self, col: &str) -> Result<i32, tokio_postgres::error::Error> {
        self.try_get::<&str, i32>(col)
    }

    fn get_string(&self, col: &str) -> Result<String, tokio_postgres::error::Error> {
        self.try_get::<&str, String>(col)
    }

    fn get_bool(&self, col: &str) -> Result<bool, tokio_postgres::error::Error> {
        self.try_get::<&str, bool>(col)
    }

    fn get_uuid(&self, col: &str) -> Result<uuid::Uuid, tokio_postgres::error::Error> {
        self.try_get::<&str, uuid::Uuid>(col)
    }

    fn optional_int(&self, col: &str) -> Result<Option<i32>, tokio_postgres::error::Error> {
        self.try_get::<&str, Option<i32>>(col)
    }

    fn optional_string(&self, col: &str) -> Result<Option<String>, tokio_postgres::error::Error> {
        self.try_get::<&str, Option<String>>(col)
    }

    fn optional_bool(&self, col: &str) -> Result<Option<bool>, tokio_postgres::error::Error> {
        self.try_get::<&str, Option<bool>>(col)
    }

    fn optional_uuid(&self, col: &str) -> Result<Option<uuid::Uuid>, tokio_postgres::error::Error> {
        self.try_get::<&str, Option<uuid::Uuid>>(col)
    }
}
