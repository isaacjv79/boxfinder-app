import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsArray,
  IsBoolean,
  MaxLength,
  Matches,
  ArrayMaxSize,
} from 'class-validator';
import { IMAGE_URL_RE, MAX_IMAGE_BASE64_LENGTH } from '../../common/image.util';

export class CreateItemDto {
  @IsString()
  @IsNotEmpty()
  containerId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_IMAGE_BASE64_LENGTH, {
    message: 'La imagen es demasiado grande (máximo ~9 MB)',
  })
  imageBase64: string; // Base64 (con o sin prefijo data:)

  // Optional manual overrides (if user wants to correct AI)
  @IsString()
  @IsOptional()
  @MaxLength(200)
  name?: string;

  @IsString()
  @IsOptional()
  @MaxLength(2000)
  description?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  category?: string;
}

export class CreateItemManualDto {
  @IsString()
  @IsNotEmpty()
  containerId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  @IsString()
  @IsOptional()
  @MaxLength(2000)
  description?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  category?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_IMAGE_BASE64_LENGTH + 100, {
    message: 'La imagen es demasiado grande (máximo ~9 MB)',
  })
  @Matches(IMAGE_URL_RE, {
    message: 'imageUrl debe ser una URL http(s) o un data:image/...;base64',
  })
  imageUrl: string;

  @IsArray()
  @IsOptional()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  tags?: string[];
}

export class UpdateItemDto {
  @IsString()
  @IsOptional()
  @MaxLength(200)
  name?: string;

  @IsString()
  @IsOptional()
  @MaxLength(2000)
  description?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  category?: string;

  @IsArray()
  @IsOptional()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  aiTags?: string[];
}

export class BorrowItemDto {
  @IsBoolean()
  isBorrowed: boolean;

  @IsString()
  @IsOptional()
  @MaxLength(200)
  borrowedTo?: string;

  @IsString()
  @IsOptional()
  @MaxLength(1000)
  borrowedNote?: string;
}

export class SearchItemsDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  query: string;

  @IsString()
  @IsOptional()
  category?: string;
}
