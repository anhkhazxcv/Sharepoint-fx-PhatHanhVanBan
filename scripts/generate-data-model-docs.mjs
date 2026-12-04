// Sinh tài liệu define field: docs/data-model/README.md + 1 file .md cho mỗi list/library.
// Nguồn duy nhất: scripts/phvb-data-model.manifest.json. KHÔNG sửa tay file .md sinh ra — sửa manifest rồi chạy lại
//   npm run export:data-model
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { inferSpType } from './data-model-shared.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const manifestPath = path.join(__dirname, 'phvb-data-model.manifest.json');
// Tài liệu dự án nằm ở thư mục docs/ cạnh repo (workspace root), không nằm trong repo.
const outputDir = path.resolve(rootDir, '..', 'docs', 'data-model');

const GENERATED_BANNER =
  '<!-- File sinh tự động từ scripts/phvb-data-model.manifest.json — KHÔNG sửa tay. Chạy: npm run export:data-model -->';

function cell(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, '<br>');
}

function table(headers, rows) {
  if (!rows.length) {
    return '_(không có)_\n';
  }
  const head = `| ${headers.join(' | ')} |`;
  const sep = `| ${headers.map(() => '---').join(' | ')} |`;
  const body = rows.map(row => `| ${row.map(cell).join(' | ')} |`).join('\n');
  return `${head}\n${sep}\n${body}\n`;
}

function listFileName(listTitle) {
  return `${listTitle}.md`;
}

function indexKey(listTitle, field) {
  return `${listTitle}::${field}`;
}

function buildListDoc(list, manifest, indexMap) {
  const fields = manifest.fields.filter(f => f.listTitle === list.listTitle);
  const indexes = manifest.indexes.filter(i => i.listTitle === list.listTitle);
  const externals = manifest.externalFields.filter(f => f.listTitle === list.listTitle);
  const relations = manifest.relationships.filter(
    r => r.fromList === list.listTitle || r.toList === list.listTitle
  );

  const fieldRows = fields.map(f => {
    const inferred = inferSpType(f);
    const indexed = indexMap.has(indexKey(f.listTitle, f.internalName)) ? 'Có' : '';
    return [
      `\`${f.internalName}\``,
      f.businessDesc,
      f.tsType,
      `${inferred.spType}${inferred.confidence === 'High' ? '' : ` _(${inferred.confidence}: cần xác nhận)_`}`,
      indexed,
      f.operations,
      f.sourceFile,
      [f.technicalNote, inferred.note].filter(Boolean).join(' · ')
    ];
  });

  return [
    GENERATED_BANNER,
    '',
    `# ${list.listTitle}`,
    '',
    `[← Tổng quan data model](README.md)`,
    '',
    table(
      ['Thuộc tính', 'Giá trị'],
      [
        ['Loại', list.listType],
        ['Mục đích', list.businessPurpose],
        ['Hằng số config', `\`${list.configConstant}\` (config/PhvbMag.configuration.ts)`],
        ['Override qua web part property', list.webPartOverride ? `\`${list.webPartOverride}\`` : '—'],
        ['Service chính', list.primaryServices]
      ]
    ),
    '## Fields',
    '',
    'Cột **SP Type** là suy luận từ code; dòng ghi "cần xác nhận" phải đối chiếu với site (chạy `scriptSharePoint/Test-PhvbSchema.ps1`).',
    '',
    table(
      ['Internal name', 'Ý nghĩa', 'TS type', 'SP Type', 'Index', 'Thao tác', 'Nguồn', 'Ghi chú'],
      fieldRows
    ),
    '## Index bắt buộc',
    '',
    'Cột dùng ở mệnh đề `$filter` đầu tiên hoặc `$orderby`. Thiếu index → query lỗi khi list vượt 5000 item.',
    '',
    table(
      ['Field', 'Lý do', 'Dùng ở'],
      indexes.map(i => [`\`${i.field}\``, i.reason, i.usedBy])
    ),
    '## Field dùng ngoài SPFx (không được xoá)',
    '',
    table(
      ['Field', 'Dùng bởi', 'Ghi chú'],
      externals.map(f => [`\`${f.field}\``, f.usedBy, f.note || ''])
    ),
    '## Quan hệ',
    '',
    table(
      ['Từ', 'Đến', 'Cardinality', 'Mô tả'],
      relations.map(r => [
        `${r.fromList}.${r.fromField}`,
        `${r.toList}.${r.toField}`,
        r.cardinality,
        r.description
      ])
    )
  ].join('\n');
}

function buildReadme(manifest, indexMap) {
  const listRows = manifest.lists.map(list => {
    const fieldCount = manifest.fields.filter(f => f.listTitle === list.listTitle).length;
    const indexCount = manifest.indexes.filter(i => i.listTitle === list.listTitle).length;
    return [
      `[${list.listTitle}](${listFileName(list.listTitle)})`,
      list.listType,
      list.businessPurpose,
      String(fieldCount),
      String(indexCount)
    ];
  });

  const enumGroups = manifest.enums.reduce((acc, e) => {
    (acc[e.enumName] = acc[e.enumName] || { source: e.source, values: [] }).values.push(e.value);
    return acc;
  }, {});

  return [
    GENERATED_BANNER,
    '',
    '# PHVB — Data model (SharePoint lists & fields)',
    '',
    `Manifest version \`${manifest.version}\` · ${manifest.lists.length} list/library · ${manifest.fields.length} field · ${manifest.indexes.length} index.`,
    '',
    '## Quy trình thay đổi schema',
    '',
    '1. Sửa `scripts/phvb-data-model.manifest.json` (thêm field → `fields[]`; query mới lọc/sắp xếp theo cột → `indexes[]`; cột do Power Automate/view dùng → `externalFields[]`).',
    '2. `npm run export:data-model` — sinh lại thư mục này và file xlsx.',
    '3. `scriptSharePoint/Test-PhvbSchema.ps1` — so manifest với site (chỉ đọc).',
    '4. `scriptSharePoint/Update-PhvbSchema.ps1` — dry-run, rồi `-Apply` để thêm index / xoá field thừa.',
    '',
    '## Lists / Libraries',
    '',
    table(['List', 'Loại', 'Mục đích', 'Số field', 'Số index'], listRows),
    '## Enum / giá trị cố định',
    '',
    table(
      ['Enum', 'Giá trị', 'Nguồn'],
      Object.entries(enumGroups).map(([name, g]) => [`\`${name}\``, g.values.join(', '), g.source])
    ),
    '## Key cấu hình (lstConfigLabelCustom)',
    '',
    table(
      ['Key', 'Mục đích', 'Ví dụ', 'Cột SP'],
      manifest.labelConfigKeys.map(k => [`\`${k.labelKey}\``, k.purpose, k.exampleValue, k.spColumns])
    ),
    '## Ghi chú',
    '',
    table(['Chủ đề', 'Chi tiết'], manifest.notes.map(n => [n.topic, n.detail])),
    '## Giới hạn SharePoint cần nhớ',
    '',
    '- **List View Threshold 5000**: query phải quét > 5000 item sẽ lỗi. Mệnh đề `$filter` đầu tiên phải là cột có index và thu hẹp kết quả < 5000; `$orderby` cũng phải là cột có index.',
    '- Tối đa **20 index** mỗi list. Cột Multi-line text (Note) không đánh index được.',
    '- `substringof()` và `startswith(FileRef, …)` không dùng được index → quét toàn bộ list.',
    `- ${indexMap.size} index khai báo trong manifest — danh sách đầy đủ ở từng file list.`,
    ''
  ].join('\n');
}

function validate(manifest) {
  const errors = [];
  const listTitles = new Set(manifest.lists.map(l => l.listTitle));
  const fieldKeys = new Set(manifest.fields.map(f => indexKey(f.listTitle, f.internalName)));

  manifest.indexes.forEach(i => {
    if (!listTitles.has(i.listTitle)) {
      errors.push(`indexes: list không tồn tại "${i.listTitle}"`);
    } else if (!fieldKeys.has(indexKey(i.listTitle, i.field))) {
      errors.push(`indexes: field "${i.listTitle}.${i.field}" chưa khai báo trong fields[]`);
    }
  });
  manifest.externalFields.forEach(f => {
    if (!listTitles.has(f.listTitle)) {
      errors.push(`externalFields: list không tồn tại "${f.listTitle}"`);
    }
  });
  manifest.fields.forEach(f => {
    if (!listTitles.has(f.listTitle)) {
      errors.push(`fields: list không tồn tại "${f.listTitle}" (field ${f.internalName})`);
    }
  });

  const perList = manifest.indexes.reduce((acc, i) => ((acc[i.listTitle] = (acc[i.listTitle] || 0) + 1), acc), {});
  Object.entries(perList).forEach(([list, count]) => {
    if (count > 20) {
      errors.push(`indexes: ${list} có ${count} index (> 20, giới hạn SharePoint)`);
    }
  });
  return errors;
}

function main() {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.indexes = manifest.indexes || [];
  manifest.externalFields = manifest.externalFields || [];

  const errors = validate(manifest);
  if (errors.length) {
    console.error('Manifest không hợp lệ:');
    errors.forEach(e => console.error(`  - ${e}`));
    process.exit(1);
  }

  const indexMap = new Set(manifest.indexes.map(i => indexKey(i.listTitle, i.field)));

  fs.mkdirSync(outputDir, { recursive: true });
  // Xoá file .md sinh ra từ lần trước (list đã bị bỏ khỏi manifest), giữ nguyên file khác.
  fs.readdirSync(outputDir)
    .filter(name => name.endsWith('.md'))
    .forEach(name => {
      const full = path.join(outputDir, name);
      if (fs.readFileSync(full, 'utf8').startsWith(GENERATED_BANNER)) {
        fs.unlinkSync(full);
      }
    });

  manifest.lists.forEach(list => {
    fs.writeFileSync(path.join(outputDir, listFileName(list.listTitle)), buildListDoc(list, manifest, indexMap), 'utf8');
  });
  fs.writeFileSync(path.join(outputDir, 'README.md'), buildReadme(manifest, indexMap), 'utf8');

  console.log(`Exported: ${outputDir} (${manifest.lists.length + 1} file)`);
}

main();
