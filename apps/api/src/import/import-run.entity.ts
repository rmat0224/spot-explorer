import { Column, Entity, PrimaryColumn } from 'typeorm';

export const ImportStatus = {
  SUCCEEDED: 'succeeded',
  PARTIALLY_SUCCEEDED: 'partially_succeeded',
  FAILED: 'failed',
} as const;
export type ImportStatus = (typeof ImportStatus)[keyof typeof ImportStatus];

@Entity('import_runs')
export class ImportRun {
  @PrimaryColumn('uuid')
  id: string;

  @Column({ name: 'file_checksum', type: 'text', nullable: true })
  fileChecksum: string | null;

  @Column({ type: 'text' })
  status: ImportStatus;

  @Column({ name: 'error_code', type: 'text', nullable: true })
  errorCode: string | null;

  @Column({ name: 'total_rows', type: 'integer' })
  totalRows: number;

  @Column({ name: 'imported_rows', type: 'integer' })
  importedRows: number;

  @Column({ name: 'skipped_rows', type: 'integer' })
  skippedRows: number;

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt: Date;

  @Column({ name: 'finished_at', type: 'timestamptz' })
  finishedAt: Date;
}
