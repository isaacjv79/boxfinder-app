import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

const normalizeEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class RegisterDto {
  @Transform(normalizeEmail)
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  @MaxLength(200)
  password: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;
}

export class LoginDto {
  @Transform(normalizeEmail)
  @IsEmail()
  email: string;

  @IsString()
  @MaxLength(200)
  password: string;
}

export class DeleteAccountDto {
  @IsString()
  @IsNotEmpty({ message: 'Escribe tu contraseña para confirmar' })
  @MaxLength(200)
  password: string;
}

export class AuthResponse {
  access_token: string;
  user: {
    id: string;
    email: string;
    name: string;
  };
}
