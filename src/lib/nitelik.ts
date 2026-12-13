import { getTableName, sql, type Column } from "drizzle-orm";

/**
 * Sütunu her zaman "tablo"."sütun" biçiminde yazar.
 * Drizzle tek tablolu sorgularda sütunu niteliksiz ("id") yazar; ilişkili alt sorguda
 * (select … from labels x where x.batch_id = "id") bu ad iç tablonun sütununa bağlanır ve sonuç sessizce yanlış olur.
 * Dış sorgunun sütununa alt sorgudan başvururken bunu kullan.
 */
export const nit = (c: Column) => sql.raw(`"${getTableName(c.table)}"."${c.name}"`);
