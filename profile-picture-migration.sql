IF OBJECT_ID('dbo.ProfilePicture', 'U') IS NULL
BEGIN
CREATE TABLE dbo.ProfilePicture (
                                    user_id VARCHAR(255) PRIMARY KEY,
                                    image_data VARBINARY(MAX) NOT NULL,
                                    mime_type VARCHAR(50) NOT NULL,
                                    updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
                                    CONSTRAINT FK_ProfilePicture_AppUser FOREIGN KEY (user_id)
                                        REFERENCES dbo.AppUser(id) ON DELETE CASCADE,
                                    CONSTRAINT CK_ProfilePicture_MimeType CHECK (mime_type IN ('image/jpeg','image/png','image/webp')),
                                    CONSTRAINT CK_ProfilePicture_Size CHECK (DATALENGTH(image_data) BETWEEN 1 AND 2097152)
);
END;