import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, Matches } from 'class-validator';
import { PUSH_LANGUAGES, type PushLanguage } from '../../push/push-messages';

export class RemovePushTokenDto {
  @ApiProperty({ example: 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]' })
  @Matches(/^Expo(nent)?PushToken\[[^\]\s]{1,200}\]$/, {
    message: 'token must be an Expo push token',
  })
  token!: string;
}

export class PushTokenDto extends RemovePushTokenDto {
  @ApiPropertyOptional({
    enum: PUSH_LANGUAGES,
    default: 'sq',
    description: 'Language of the push texts',
  })
  @IsOptional()
  @IsIn(PUSH_LANGUAGES)
  language?: PushLanguage;
}
