import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** 取り込みでスキップした行と、その理由（ADR-0002 / ADR-0003） */
@Entity('import_errors')
export class ImportError {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'import_run_id', type: 'uuid' })
  importRunId: string;

  /** CSV ファイル上の行番号（ヘッダーが 1 行目） */
  @Column({ name: 'row_number', type: 'integer' })
  rowNumber: number;

  @Column({ name: 'raw_row', type: 'text' })
  rawRow: string;

  @Column({ name: 'reason_code', type: 'text' })
  reasonCode: string;

  @Column({ type: 'text' })
  message: string;
}
