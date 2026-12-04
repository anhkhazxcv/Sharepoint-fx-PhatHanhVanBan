// Shared helpers for data-model generators (xlsx + markdown). Single place for SP type inference.

export function inferSpType(field) {
  const name = field.internalName;
  const tsType = field.tsType || 'string';

  if (name === 'Id' && tsType === 'number') {
    return { spType: 'Counter', confidence: 'High', note: '' };
  }

  if (['Created', 'Modified', 'TimeLastModified'].includes(name) ||
    /^Ngay/i.test(name) || /^Date_/i.test(name) || /^HieuLuc/i.test(name)) {
    return { spType: 'DateTime', confidence: 'High', note: name === 'Modified' || name === 'Created' ? 'Built-in' : '' };
  }

  if (tsType === 'boolean' || /^Is[A-Z]/.test(name)) {
    return { spType: 'Yes/No', confidence: 'High', note: '' };
  }

  if (tsType === 'number' || ['IDFolderOld', 'LibraryItemId', 'IdThuMuc', 'ItemId', 'ThuTu', 'FSObjType'].includes(name)) {
    return { spType: 'Number', confidence: 'High', note: name === 'FSObjType' ? '0=file, 1=folder' : '' };
  }

  if (['Author', 'Editor'].includes(name)) {
    return { spType: 'Person (Built-in)', confidence: 'High', note: 'Đọc qua $expand=<Field>/Title' };
  }

  if (['FileRef', 'FileDirRef', 'FileLeafRef', 'UniqueId', 'Name', 'ServerRelativeUrl', 'EffectiveBasePermissions'].includes(name)) {
    return { spType: 'Built-in (Document Library)', confidence: 'High', note: '' };
  }

  if (['StatusApproved', 'LoaiYeuCau', 'TrangThai_ThucHien', 'LoaiLienKet'].includes(name)) {
    return { spType: 'Choice', confidence: 'Medium', note: 'Verify Choice vs Text trên site' };
  }

  if (['PheDuyet', 'NguoiGopY', 'ThamDinh'].includes(name)) {
    return { spType: 'Text (Multi-line)', confidence: 'Medium', note: 'Danh sách participant dạng text' };
  }

  if (/^TomTat/i.test(name) || name === 'NoiDung' || /^GhiChu/i.test(name) ||
    name === 'BodyEmail' || name === 'RequestPayload' || name === 'RequestFields' ||
    name === 'ErrorMessage' || name === 'Notes' || name === 'Value') {
    const note = name === 'BodyEmail' ? 'Có thể Enhanced rich text trên site' : '';
    return { spType: 'Note (Multiline)', confidence: 'Medium', note };
  }

  if (name === 'Label') {
    return { spType: 'Text (Single line)', confidence: 'Medium', note: 'Key cấu hình' };
  }

  if (name === 'Title' && field.listTitle === 'PHVB_Role') {
    return { spType: 'Choice', confidence: 'Medium', note: 'dc | admin | superAdmin' };
  }

  return { spType: 'Text (Single line)', confidence: 'High', note: '' };
}
