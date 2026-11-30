import { Transform } from 'class-transformer';
import {
  IsString,
  IsNotEmpty,
  IsInt,
  IsOptional,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateContainerDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  @IsInt()
  @Min(1)
  row: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  column: string; // A, B, C, etc.

  @IsString()
  @IsOptional()
  @MaxLength(2000)
  description?: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  color?: string; // Hex color for visual identification

  @IsString()
  @IsOptional()
  parentId?: string; // Parent container ID for hierarchy

  @IsString()
  @IsOptional()
  teamId?: string; // Team ID for shared containers

  /** Etiqueta QR preimpresa a vincular (UUID). */
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsUUID('all', { message: 'qrCode debe ser un UUID válido' })
  qrCode?: string;
}

export class UpdateContainerDto {
  @IsString()
  @IsOptional()
  @MaxLength(200)
  name?: string;

  @IsInt()
  @Min(1)
  @IsOptional()
  row?: number;

  @IsString()
  @IsOptional()
  @MaxLength(10)
  column?: string;

  @IsString()
  @IsOptional()
  @MaxLength(2000)
  description?: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  color?: string;

  /** `null` o '' quita la caja padre. Solo el dueño puede cambiarlo. */
  @IsString()
  @IsOptional()
  parentId?: string | null;

  /** `null` o '' quita el equipo. Solo el dueño puede cambiarlo. */
  @IsString()
  @IsOptional()
  teamId?: string | null;
}
