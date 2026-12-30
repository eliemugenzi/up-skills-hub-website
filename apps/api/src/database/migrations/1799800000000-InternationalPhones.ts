import { toInternationalPhone } from '@up-skills-hub/shared';
import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * Stores every phone number in full international form (decided 30 Dec 2026),
 * so it is shown with its country code everywhere: "0788 412 900" becomes
 * "+250788412900", a Brazilian "11 91234-5678" becomes "+5511912345678".
 *
 * - registrations: read in the applicant's chosen country.
 * - users: read in the country of the registration they were created from
 *   (matched on the number as it was typed), otherwise as Rwandan.
 * - inbox_messages: the public forms only take Rwandan numbers.
 * Numbers that can't be read are left as they are. Payments already store
 * +250 numbers. There is no down: the converted numbers are the same numbers.
 */
export class InternationalPhones1799800000000 implements MigrationInterface {
  name = 'InternationalPhones1799800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const registrations: { id: string; phone: string; country: string }[] = await queryRunner.query(
      `SELECT id, phone, country FROM registrations WHERE phone IS NOT NULL`,
    );
    const countryOf = new Map(registrations.map((row) => [row.phone, row.country]));

    const users: { id: string; phone: string }[] = await queryRunner.query(
      `SELECT id, phone FROM users WHERE phone IS NOT NULL`,
    );
    for (const user of users) {
      const phone = toInternationalPhone(user.phone, countryOf.get(user.phone) ?? 'RW');
      if (phone !== user.phone) {
        await queryRunner.query(`UPDATE users SET phone = $1 WHERE id = $2`, [phone, user.id]);
      }
    }

    for (const row of registrations) {
      const phone = toInternationalPhone(row.phone, row.country);
      if (phone !== row.phone) {
        await queryRunner.query(`UPDATE registrations SET phone = $1 WHERE id = $2`, [
          phone,
          row.id,
        ]);
      }
    }

    const messages: { id: string; phone: string }[] = await queryRunner.query(
      `SELECT id, phone FROM inbox_messages WHERE phone IS NOT NULL`,
    );
    for (const message of messages) {
      const phone = toInternationalPhone(message.phone);
      if (phone !== message.phone) {
        await queryRunner.query(`UPDATE inbox_messages SET phone = $1 WHERE id = $2`, [
          phone,
          message.id,
        ]);
      }
    }
  }

  public async down(): Promise<void> {
    // Nothing to undo: the numbers are unchanged, only written in full.
  }
}
