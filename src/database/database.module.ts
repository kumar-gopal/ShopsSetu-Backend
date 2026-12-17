import { Logger, Module, OnModuleInit } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { InjectConnection, MongooseModule } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { appConfig } from '../config/app.config.js';
import { dbConfig } from '../config/db.config.js';

@Module({
  imports: [
    MongooseModule.forRootAsync({
      inject: [dbConfig.KEY, appConfig.KEY],
      useFactory: (
        database: ConfigType<typeof dbConfig>,
        app: ConfigType<typeof appConfig>,
      ) => ({
        uri: database.url,
        maxPoolSize: database.maxPoolSize,
        minPoolSize: 2,
        serverSelectionTimeoutMS: 5_000,
        socketTimeoutMS: 45_000,
        autoIndex: !app.isProduction,
      }),
    }),
  ],
  exports: [MongooseModule],
})
export class DatabaseModule implements OnModuleInit {
  private readonly logger = new Logger(DatabaseModule.name);

  constructor(@InjectConnection() private readonly connection: Connection) {}

  onModuleInit(): void {
    // readyState === 1 means MongoDB is already connected
    if (this.connection.readyState === 1) {
      this.logger.log(`MongoDB Connected`);
    }

    // Still listen for future drops/reconnects during runtime
    this.connection.on('connected', () => {
      this.logger.log('MongoDB connected');
    });
    this.connection.on('disconnected', () => {
      this.logger.warn('MongoDB disconnected');
    });
    this.connection.on('reconnected', () => {
      this.logger.log('MongoDB reconnected');
    });
    this.connection.on('error', (err: Error) => {
      this.logger.error({ err }, 'MongoDB connection error');
    });
  }
}