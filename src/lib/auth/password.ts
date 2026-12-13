import bcrypt from "bcryptjs";

/** Şifre kuralı: en az 8 karakter, en az bir harf ve bir rakam, yaygın şifre değil */
const COMMON = new Set(["12345678", "password", "password1", "qwerty123", "11111111", "123456789", "abc12345", "parola123", "sifre123"]);

export function validatePassword(pw: string): string | null {
  if (pw.length < 8) return "Şifre en az 8 karakter olmalıdır.";
  if (!/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(pw) || !/\d/.test(pw)) return "Şifre en az bir harf ve bir rakam içermelidir.";
  if (COMMON.has(pw.toLowerCase())) return "Bu şifre çok yaygın, başka bir şifre seçin.";
  return null;
}

export const hashPassword = (pw: string) => bcrypt.hash(pw, 11);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);
