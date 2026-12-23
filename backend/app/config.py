from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file='.env', extra='ignore')
    environment: str = 'development'
    database_url: str = 'sqlite:///./spotme.db'
    campus_domain: str = 'usm.edu'
    campus_name: str = 'University of Southern Mississippi'
    cors_origins: str = 'http://localhost:8081,http://localhost:19006'
    smtp_host: str = ''
    smtp_port: int = 587
    smtp_user: str = ''
    smtp_password: str = ''
    mail_from: str = 'SpotMe <noreply@example.com>'


settings = Settings()
