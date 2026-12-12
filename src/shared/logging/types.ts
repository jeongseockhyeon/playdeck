export type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';

export type LogCategory = 'APP' | 'DATABASE' | 'IPC' | 'SYSTEM' | 'UI';

export interface StructuredLogInput {
  level: LogLevel;
  category: LogCategory;
  module: string;
  eventCode: string;
  message: string;
  correlationId?: string;
  details?: Record<string, unknown>;
  relatedEntityType?: string;
  relatedEntityId?: string;
}

export interface StructuredLogEntry extends StructuredLogInput {
  timestamp: string;
}
