# phvb — Phát hành văn bản nội bộ (PHVB)

SPFx 1.20 web part `PhvbMagWebPart`: quản lý vòng đời văn bản nội bộ (soạn thảo → góp ý → thẩm định → phê duyệt → cấp số → ban hành) trên SharePoint Online và Teams. Dùng React 17, Fluent UI v8, TypeScript 4.7, Node 18.

## Tài liệu

Tài liệu dự án nằm ở thư mục [`../docs/`](../docs/README.md), cạnh repo, không nằm trong repo:

| Tài liệu | Nội dung |
| --- | --- |
| [BRD_PHVB.md](../docs/BRD_PHVB.md) | Yêu cầu nghiệp vụ, luồng trạng thái, ma trận quyền, email |
| [SAD_PHVB.md](../docs/SAD_PHVB.md) | Kiến trúc, luồng xử lý, bảo mật, triển khai, nợ kỹ thuật |
| [CSDL_PHVB.md](../docs/CSDL_PHVB.md) | Thiết kế dữ liệu: ERD, list/field, index, cấu hình, enum |
| [data-model/](../docs/data-model/README.md) | Field theo từng list (sinh tự động) |

Script quản trị schema site: [`../scriptSharePoint/`](../scriptSharePoint/README.md).

Quy ước code, lệnh build và giới hạn SharePoint dành cho người phát triển: [CLAUDE.md](CLAUDE.md).

## Lệnh thường dùng

```bash
npm install
npm run serve              # workbench local
npm run build:uat          # gói sharepoint/solution/phvb-uat.sppkg
npm run build:prod         # gói sharepoint/solution/phvb-prod.sppkg
npm run export:data-model  # sinh lại ../docs/data-model và file xlsx từ scripts/phvb-data-model.manifest.json
```

Lệnh build UAT/PROD ghi đè một số file cấu hình đang được git theo dõi. Chi tiết xem [CLAUDE.md](CLAUDE.md).
