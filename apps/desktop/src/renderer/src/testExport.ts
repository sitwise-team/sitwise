const SESSION_CSV_NAME = /^P\d+_S\d+_\d{4}-\d{2}-\d{2}\.csv$/;

export type TestExportValidation =
  | { ok: true; filename: string; rowCount: number }
  | { ok: false; message: string };

/**
 * Validates that a test session export is a single numeric-only CSV
 * before writing it into the append-only test_locked/ folder.
 */
export function validateTestSessionExport(filename: string, csv: string): TestExportValidation {
  if (!SESSION_CSV_NAME.test(filename)) {
    return {
      ok: false,
      message: 'Test oturumu dosya adı PXX_SXX_YYYY-MM-DD.csv biçiminde olmalıdır.',
    };
  }
  if (csv.includes('\0') || csv.includes('data:image')) {
    return {
      ok: false,
      message: 'Kilitli dışa aktarım yalnızca sayısal CSV içerebilir; görüntü içeremez.',
    };
  }
  const lines = csv
    .trim()
    .split(/\r?\n/)
    .filter((line) => line.length > 0);
  if (lines.length < 2 || !lines[0].startsWith('person_code,')) {
    return {
      ok: false,
      message: 'Her test oturumu geçerli başlık ve en az bir veri satırı içermelidir.',
    };
  }
  return { ok: true, filename, rowCount: lines.length - 1 };
}
