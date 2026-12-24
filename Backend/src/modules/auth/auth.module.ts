import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminUsersController } from 'src/modules/auth/admin-users.controller';
import { AuthController } from 'src/modules/auth/auth.controller';
import { AuthService } from 'src/modules/auth/auth.service';
import { GoogleTokenVerifier } from 'src/modules/auth/google-token.verifier';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from 'src/modules/auth/guards/permissions.guard';
import { RolesGuard } from 'src/modules/auth/guards/roles.guard';
import {
  GOOGLE_TOKEN_VERIFIER,
  USERS_REPOSITORY,
} from 'src/modules/auth/interfaces/auth.interface';
import { UserEntity, UserSchema } from 'src/modules/auth/schemas/user.schema';
import { UsersController } from 'src/modules/auth/users.controller';
import {
  UsersMongoRepository,
  UsersUnavailableRepository,
} from 'src/modules/auth/users.repository';

@Module({})
export class AuthModule {
  static register(withDatabase: boolean): DynamicModule {
    const commonProviders = [
      AuthService,
      JwtAuthGuard,
      RolesGuard,
      PermissionsGuard,
      {
        provide: GOOGLE_TOKEN_VERIFIER,
        useClass: GoogleTokenVerifier,
      },
    ];

    if (!withDatabase) {
      return {
        global: true,
        module: AuthModule,
        controllers: [AuthController, UsersController, AdminUsersController],
        providers: [
          ...commonProviders,
          {
            provide: USERS_REPOSITORY,
            useClass: UsersUnavailableRepository,
          },
        ],
        exports: [
          AuthService,
          JwtAuthGuard,
          RolesGuard,
          PermissionsGuard,
          USERS_REPOSITORY,
        ],
      };
    }

    return {
      global: true,
      module: AuthModule,
      imports: [
        MongooseModule.forFeature([
          { name: UserEntity.name, schema: UserSchema },
        ]),
      ],
      controllers: [AuthController, UsersController, AdminUsersController],
      providers: [
        ...commonProviders,
        {
          provide: USERS_REPOSITORY,
          useClass: UsersMongoRepository,
        },
      ],
      exports: [
        AuthService,
        JwtAuthGuard,
        RolesGuard,
        PermissionsGuard,
        USERS_REPOSITORY,
      ],
    };
  }
}
