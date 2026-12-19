import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { TransactionType, TransactionStatus } from '../transaction.types';
@Entity({ name: 'transaction' })
export class TransactionEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') userId: string;
  @Column('uuid', { nullable: true }) recipient: string;
  @Column('varchar') amount: string;
  @Column('varchar') type: TransactionType;
  @Column('varchar', { default: TransactionStatus.INPROGRESS }) status: TransactionStatus;
  @Column('varchar') step: string;
  @Column('varchar', { nullable: true }) reason: string;
  @CreateDateColumn({ name: 'created_at' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at' }) updatedAt: Date;
}
