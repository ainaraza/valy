"""Password hashing, with Argon2."""

from pwdlib import PasswordHash
from pwdlib.hashers.argon2 import Argon2Hasher

_hasher = PasswordHash((Argon2Hasher(),))

# Verified against when the account does not exist or has no password yet,
# so the response time does not tell whether an email has an account.
_DUMMY_HASH = _hasher.hash("valy-dummy-password")


class PasswordService:
    """Hash and verify passwords."""

    def hash(self, password: str) -> str:
        """Return the hash to store for this password."""
        return _hasher.hash(password)

    def verify(self, password: str, password_hash: str | None) -> bool:
        """Tell whether the password matches the hash. A missing hash never
        matches, but costs the same time as a real verification."""
        if password_hash is None:
            _hasher.verify(password, _DUMMY_HASH)
            return False
        return _hasher.verify(password, password_hash)
