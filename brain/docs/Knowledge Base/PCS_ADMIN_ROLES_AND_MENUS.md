# PCS Cargo — Admin Roles & Sidebar Menu Structure

**Version:** 1.0  
**Updated:** 19 May 2026  
**Purpose:** ระบุ sidebar menu ของแต่ละ role ใน Admin System สำหรับใช้ build Next.js

---

## สารบัญ

- [Role Mapping Overview](#role-mapping-overview)
- [CompanyType 1: CargoAndFreight](#companytype-1-cargoandfreight)
  - [CEO](#1-ceo--super-admin)
  - [HR Manager](#2-hr-manager)
  - [HR Staff](#3-hr-staff)
  - [Maid / แม่บ้าน](#4-maid--แม่บ้าน)
  - [QA & QC](#5-qa--qc)
  - [Accounting Manager](#6-accounting-manager)
  - [Accounting Staff](#7-accounting-staff)
  - [Marketing Manager](#8-marketing-manager)
  - [Pricing](#9-pricing)
  - [Marketing / Creative](#10-marketing--creative)
  - [Graphic / Editing](#11-graphic--editing)
  - [Sales All (Marketing Dept)](#12-sales-all-marketing-dept)
  - [IT Frontend](#13-it-frontend)
  - [IT Backend](#14-it-backend)
  - [IT Fullstack](#15-it-fullstack)
- [CompanyType 2: Freight](#companytype-2-freight)
  - [Freight Sales Manager](#16-freight-sales-manager)
  - [Freight Sales](#17-freight-sales)
  - [Export Manager](#18-export-manager)
  - [CS / Doc Export](#19-cs--doc-export)
  - [Shipping Doc Export](#20-shipping-doc-export)
  - [Shipping Clearance (Export)](#21-shipping-clearance-export)
  - [Shipping Clearance (Import & Export)](#22-shipping-clearance-import--export)
  - [Messenger (Export Dept)](#23-messenger-export-dept)
  - [Import Manager](#24-import-manager)
  - [CS & Doc Import](#25-cs--doc-import)
  - [Shipping Doc Import](#26-shipping-doc-import)
  - [Shipping Clearance (Import)](#27-shipping-clearance-import)
  - [Messenger (Import Dept)](#28-messenger-import-dept)
- [CompanyType 3: Cargo](#companytype-3-cargo)
  - [Cargo Sales Manager](#29-cargo-sales-manager)
  - [Cargo Sales](#30-cargo-sales)
  - [CS Purchasing](#31-cs-purchasing)
  - [Warehouse Manager](#32-warehouse-manager)
  - [Warehouse Staff](#33-warehouse-staff)
  - [Driver](#34-driver)
- [Shared Menu Modules (OOP Components)](#shared-menu-modules-oop-components)
- [Route Map ทุก URL](#route-map-ทุก-url)

---

## Role Mapping Overview

```
left-menu.php → switch(companyType) → switch(department) → switch(section)
```

| companyType | ชื่อบริษัท | department | section | Role |
|---|---|---|---|---|
| 1 | CargoAndFreight | 0 | 0 | CEO / Super Admin |
| 1 | CargoAndFreight | 1 | 1 | CEO / Super Admin |
| 1 | CargoAndFreight | 2 | 2 | HR Manager |
| 1 | CargoAndFreight | 2 | 3 | HR Staff |
| 1 | CargoAndFreight | 2 | 4 | Maid |
| 1 | CargoAndFreight | 3 | 5 | QA & QC |
| 1 | CargoAndFreight | 3 | 6 | QA & QC |
| 1 | CargoAndFreight | 3 | 7 | QA & QC |
| 1 | CargoAndFreight | 4 | 8 | Accounting Manager |
| 1 | CargoAndFreight | 4 | 9 | Accounting Staff |
| 1 | CargoAndFreight | 5 | 10 | Marketing Manager |
| 1 | CargoAndFreight | 5 | 11 | Pricing |
| 1 | CargoAndFreight | 5 | 12 | Marketing / Creative |
| 1 | CargoAndFreight | 5 | 13 | Graphic / Editing |
| 1 | CargoAndFreight | 5 | 18 | Sales All |
| 1 | CargoAndFreight | 6 | 15 | IT Frontend |
| 1 | CargoAndFreight | 6 | 16 | IT Backend |
| 1 | CargoAndFreight | 6 | 17 | IT Fullstack |
| 2 | Freight | 1 | 1 | Freight Sales Manager |
| 2 | Freight | 1 | 2 | Freight Sales |
| 2 | Freight | 2 | 3 | Export Manager |
| 2 | Freight | 2 | 4 | CS / Doc Export |
| 2 | Freight | 2 | 5 | Shipping Doc Export |
| 2 | Freight | 2 | 6 | Shipping Clearance |
| 2 | Freight | 2 | 7 | Shipping Clearance Import & Export |
| 2 | Freight | 2 | 8 | Messenger (Export) |
| 2 | Freight | 3 | 9 | Import Manager |
| 2 | Freight | 3 | 10 | CS & Doc Import |
| 2 | Freight | 3 | 11 | Shipping Doc Import |
| 2 | Freight | 3 | 12 | Shipping Clearance Import |
| 2 | Freight | 3 | 13 | Shipping Clearance Import & Export |
| 2 | Freight | 3 | 14 | Messenger (Import) |
| 3 | Cargo | 1 | 1 | Cargo Sales Manager |
| 3 | Cargo | 1 | 2 | Cargo Sales |
| 3 | Cargo | 2 | 3 | CS Purchasing |
| 3 | Cargo | 2 | 4 | CS Purchasing |
| 3 | Cargo | 3 | 5 | Warehouse Manager |
| 3 | Cargo | 3 | 6 | Warehouse Staff |
| 3 | Cargo | 3 | 7 | Driver |

---

## CompanyType 1: CargoAndFreight

---

### 1. CEO / Super Admin
**File:** `CargoAndFreight/CEO/CEO.php`  
**Condition:** `companyType=1, department=0, section=0` หรือ `department=1, section=1`

```
Dashboard
  ├── Dashboard All                          /index.php?c=all
  ├── Dashboard Freight                      /index.php?c=freight
  └── Dashboard Cargo                        /index.php?c=cargo

── Cargo & Freight ──────────────────────────
ฝ่ายทรัพยากรบุคคล
  ├── จัดการทรัพยากรบุคคล
  │   ├── ผังองค์กรแบบภาพ                   /organization-chart.php
  │   ├── ผังองค์กรแบบตาราง                  /organization-table.php
  │   ├── สรรหาบุคคล
  │   │   ├── ลงประกาศรับสมัครงาน
  │   │   ├── รายชื่อคนสมัครงาน
  │   │   ├── นัดสัมภาษณ์งาน
  │   │   ├── รอสรุปผลสัมภาษณ์งาน
  │   │   └── รอเข้าทำงาน
  │   ├── ทรัพยากรบุคคล
  │   │   ├── พนักงานทั้งหมด                 /admin-table.php?s=1
  │   │   ├── พนักงานประจำทั้งหมด             /admin-table.php?type=1
  │   │   ├── เด็กฝึกงาน/สหกิจทั้งหมด        /admin-table.php?type=3and4
  │   │   ├── Partner ทั้งหมด                /admin-table.php?type=5
  │   │   │   ├── All Partner               /admin-table.php?type=5&s=1
  │   │   │   ├── Messenger                  /admin-table.php?type=5&position=messenger
  │   │   │   ├── Shipping Clearance
  │   │   │   │   ├── Import                 /admin-table.php?type=5&position=shipping-import
  │   │   │   │   ├── Export                 /admin-table.php?type=5&position=shipping-export
  │   │   │   │   └── Import & Export        /admin-table.php?type=5&position=shipping-importAndExport
  │   │   │   └── Driver
  │   │   │       ├── Driver ทั้งหมด          /admin-table.php?type=5&position=driver&truck-type=all
  │   │   │       ├── 4 ล้อ                  /admin-table.php?...&truck-type=4Wheels
  │   │   │       ├── 6 ล้อ                  /admin-table.php?...&truck-type=6Wheels
  │   │   │       ├── 10 ล้อ                 /admin-table.php?...&truck-type=10Wheels
  │   │   │       ├── หัวลาก 20'             /admin-table.php?...&truck-type=tractorHead20ft
  │   │   │       └── หัวลาก 40'             /admin-table.php?...&truck-type=tractorHead40ft
  │   │   ├── Cargo & Freight               /admin-table.php?c=1&s=1
  │   │   ├── Freight                       /admin-table.php?c=2&s=1
  │   │   ├── Cargo                         /admin-table.php?c=3&s=1
  │   │   ├── รายชื่อคนในบ้าน                /admin-table.php?type=7&s=1
  │   │   ├── พนักงานลาออก/หมดเวลา           /admin-table.php?s=2
  │   │   ├── บัญชีธนาคารพนักงาน             /admin-acc.php
  │   │   └── พนักงานที่เชื่อม Line notify    /admin-table-linenotify.php
  │   └── รายงานการเข้าทำงาน
  │       ├── แดชบอร์ดการเข้างาน             /time-attendance-system.php
  │       ├── บันทึกวันหยุดงาน
  │       │   ├── วันหยุดประเพณี             /time-attendance-system.php?page=add-holiday
  │       │   └── วันหยุดแม่บ้าน              /time-attendance-system.php?page=add-holiday-maid
  │       ├── บันทึกการลางาน
  │       │   ├── การลาทั้งหมด              ?page=leave-record&q=all
  │       │   ├── ลาป่วย                    ?page=leave-record&q=sick-leave
  │       │   ├── ลากิจ                     ?page=leave-record&q=personal-leave
  │       │   ├── ลาพักร้อน                  ?page=leave-record&q=take-annual-leave
  │       │   ├── ลาคลอด                    ?page=leave-record&q=maternity-leave
  │       │   └── เพิ่มการลา                 ?page=leave-record&action=add
  │       ├── บันทึกเวลาเข้าทำงาน
  │       │   ├── จากเครื่องสแกนประตู
  │       │   │   ├── อัปโหลดข้อมูลใหม่     ?page=add-history&device=scaner
  │       │   │   ├── ประวัติอัปโหลด         ?page=history&device=scaner
  │       │   │   └── สรุปการเข้างาน         ?page=summarize&device=scaner
  │       │   └── จากมือถือ
  │       │       ├── ปรับข้อมูลใหม่          ?page=add-history&device=mobile
  │       │       ├── ประวัติการเข้างาน       ?page=history&device=mobile
  │       │       └── สรุปการเข้างาน          ?page=summarize&device=mobile
  │       ├── KPI
  │       ├── โบนัส
  │       ├── ตั้งเงินเดือนพนักงาน
  │       ├── สรุปเงินเดือน
  │       └── ประวัติการจ่ายเงินเดือน
  └── จัดการทรัพย์สินองค์กร
      ├── ซ่อมบำรุงทรัพย์สินองค์กร
      │   └── รายชื่อติดต่อบุคคลภายนอก       /contact-list-outsider.php
      ├── จัดซื้อทรัพย์สินเข้าองค์กร
      │   └── ลงเบิกค่าใช้จ่าย               /disbursement-of-expenses/
      ├── สต๊อกของใช้ในองค์กร               /stock-used-organization/
      └── เครื่องมือในการทำงาน
          ├── เบอร์โทรในองค์กร               /organization-tell.php
          ├── อีเมลในองค์กร                  /organization-email.php
          ├── ไลน์ในองค์กร                   /organization-line.php
          ├── WeChat ในองค์กร               /organization-wechat.php
          └── โดเมนเนม ขององค์กร             /organization-domainname.php

QA & QC
  ├── PCS Freight (placeholder)
  └── PCS Cargo
      ├── รอชำระสินค้าเกิน 1 วัน
      │   ├── ที่ต้องดำเนินการ               /delayedPaymentShop.php?s=1
      │   └── ประวัติการตามงาน               /delayedPaymentShop.php
      ├── รอชำระค่านำเข้าเกิน 2 วัน
      │   ├── ที่ต้องดำเนินการ               /delayedPaymentForwarder.php?s=1
      │   └── ประวัติการตามงาน               /delayedPaymentForwarder.php
      ├── รายการยกเลิกออเดอร์
      │   ├── ที่ต้องดำเนินการ               /orderCancellationList.php?s=1
      │   └── ประวัติการตามงาน               /orderCancellationList.php
      ├── เครดิตเกินกำหนด
      │   ├── ที่ต้องดำเนินการ               /creditOverdueForwarder.php?s=1
      │   └── ประวัติการตามงาน               /creditOverdueForwarder.php
      ├── สั่งซื้อรอเกิน 10 นาที
      │   ├── ที่ต้องดำเนินการ               /shopS1Over10Min.php?s=1
      │   └── ประวัติการตามงาน               /shopS1Over10Min.php
      ├── สั่งซื้อรอร้านจีนส่งเกิน 2 วัน
      │   ├── ที่ต้องดำเนินการ               /chineseShopDelay.php?s=1
      │   └── ประวัติการตามงาน               /chineseShopDelay.php
      ├── รอเข้าโกดังจีนเกิน 2 วัน
      │   ├── ที่ต้องดำเนินการ               /delayedWarehouseChineseEntry.php?s=1
      │   └── ประวัติการตามงาน               /delayedWarehouseChineseEntry.php
      ├── กำลังมาไทยเกินกำหนด
      │   ├── ที่ต้องดำเนินการ               /thaiDeliveryDelay.php?s=1
      │   └── ประวัติการตามงาน               /thaiDeliveryDelay.php
      ├── สินค้าไม่มีเจ้าของ
      │   ├── ที่ต้องดำเนินการ               /ownerlessProducts.php?s=1
      │   └── ประวัติการตามงาน               /ownerlessProducts.php
      ├── เตรียมส่งเกินกำหนด
      │   ├── ที่ต้องดำเนินการ               /shippingPrepOverdue.php?s=1
      │   └── ประวัติการตามงาน               /shippingPrepOverdue.php
      ├── ไม่ติดต่อลูกค้าใหม่เกิน 2 วัน
      │   ├── ที่ต้องดำเนินการ               /newClientFollowUpDelay.php?s=1
      │   └── ประวัติการตามงาน               /newClientFollowUpDelay.php
      └── ย้ายพนักงานขายที่ดูแลลูกค้า
          ├── ย้ายพนักงานขายที่ดูแลลูกค้า    /transferSalesCustomers.php
          └── ประวัติการแก้ไขข้อมูล           /transferSalesCustomers.php?page=history

จัดการลูกค้า
  ├── ลูกค้า PCS Cargo
  │   ├── ค้นหารหัสสมาชิก                   /users-search.php
  │   ├── สมาชิกทั้งหมด                      /users/all/
  │   ├── สมาชิกทั่วไป                       /users/general/
  │   ├── สมาชิก VIP                         /users/vip/
  │   ├── สมาชิก SVIP                        /users/svip/
  │   ├── สมาชิกนิติบุคคล                    /users/corporation/
  │   ├── สมาชิกเครดิต                       /users/credit/
  │   └── สมาชิกคิดค่าเทียบ                  /users/comparison/
  └── ลูกค้า PCS Freight
      └── [Freight user menu]

รายการเบิกเงิน
  ├── PCS Freight
  │   ├── ทำรายการเบิกเงิน                   /report-shops-profit-pay.php
  │   └── ประวัติการทำรายการ                  /report-shops-profit-pay-history.php
  └── PCS Cargo
      ├── เบิกเงินค่าสินค้า
      │   ├── ทำรายการเบิกเงิน               /report-shops-profit-pay.php
      │   └── ประวัติการทำรายการ              /report-shops-profit-pay-history.php
      ├── ค่าตู้สินค้า
      │   ├── อนุมัติรายการ                  /cnt-hs/?q=1
      │   └── ประวัติรายการ                  /cnt-hs/
      ├── ค่าขนส่งไทย
      │   ├── อนุมัติรายการ                  /freight-th/?q=1
      │   └── ประวัติรายการ                  /freight-th/
      ├── รายงานลูกค้าตัวแทน
      │   ├── อนุมัติรายการเบิกเงิน           /report-user-sales-history/?s=2
      │   ├── ประวัติจ่ายเงินลูกค้าตัวแทน     /report-user-sales-history/
      │   ├── THADA.VIP                      /report-user-sales/THADAVIP/
      │   ├── SIN.VIP                        /report-user-sales/SINVIP/
      │   ├── OOAEOM.VIP                     /report-user-sales/OOAEOMVIP/
      │   └── SWAN                           /report-user-sales/SWAN/
      ├── โบนัสเซลล์
      │   ├── อนุมัติรายการ                  /withdraw-commission-sale.php?q=1
      │   └── ประวัติรายการ                  /withdraw-commission-sale.php
      ├── โบนัสล่ามจีน
      │   ├── อนุมัติรายการ                  /withdraw-commission-interpreter.php?q=1
      │   └── ประวัติรายการ                  /withdraw-commission-interpreter.php
      └── พนักงานขับรถ (placeholder)

── Freight ──────────────────────────────────
รายงานรับรู้รายได้ Freight (Freight acc module)

── Cargo ────────────────────────────────────
กระเป๋าสตางค์                               → [MODULE: wallet]
บริการฝากสั่งสินค้า                          → [MODULE: purchasing]
บริการฝากนำเข้า                             → [MODULE: forwarder]
บริการฝากโอน/ชำระ                           → [MODULE: payment]
ออกรายงาน                                   → [MODULE: report]
รายงานรับรู้รายได้ Cargo                     → [MODULE: acc]

── Settings ─────────────────────────────────
ตั้งค่าระบบ Cargo                            → [MODULE: settings]

── Learning ─────────────────────────────────
ระเบียบและสัญญา                              /regulations-contracts/
โปรแกรมฝึกอบรม                              /training-programs/
ข่าวสาร                                     /news-feed/
ข้อกำหนดการใช้งาน                            /terms-of-service/

── Extension ────────────────────────────────
ตรวจสอบนิติบุคคล                             /check-juristic/
การขนส่งไทย                                 /thai-transport/
ห้องประชุม                                   /meeting-room-booking/
ประวัติการใช้งาน                             /history/
```

---

### 2. HR Manager
**File:** `CargoAndFreight/HR/HRManager.php`  
**Condition:** `companyType=1, department=2, section=2`

> เมนูเหมือน HR Staff + สิทธิ์จัดการเพิ่มเติม (approve leave, salary management)

```
Dashboard                                    /
── Cargo & Freight ──────────────────────────
ฝ่ายทรัพยากรบุคคล (Full access)
  ├── จัดการทรัพยากรบุคคล                    [MODULE: hr-manage-human-resource - Full]
  └── จัดการทรัพย์สินองค์กร                  [MODULE: hr-manage-corporate-assets]
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

### 3. HR Staff
**File:** `CargoAndFreight/HR/HR.php`  
**Condition:** `companyType=1, department=2, section=3`

```
Dashboard                                    /
── Cargo & Freight ──────────────────────────
ฝ่ายทรัพยากรบุคคล
  ├── จัดการทรัพยากรบุคคล
  │   ├── ผังองค์กร (ดูได้)
  │   ├── ทรัพยากรบุคคล (จัดการ)
  │   └── รายงานการเข้าทำงาน (limited)
  └── จัดการทรัพย์สินองค์กร
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
  ├── เครื่องมือในการทำงาน
  ├── บันทึกเวลาเข้างาน (self)
  ├── รายชื่อพนักงาน
  └── ห้องประชุม
```

---

### 4. Maid / แม่บ้าน
**File:** `CargoAndFreight/HR/Maid.php`  
**Condition:** `companyType=1, department=2, section=4`

```
Dashboard                                    /
── Extension ────────────────────────────────
  ├── บันทึกเวลาเข้างาน (self)
  └── ประวัติการใช้งาน
```

---

### 5. QA & QC
**File:** `CargoAndFreight/QAAndQC/QAAndQC.php`  
**Condition:** `companyType=1, department=3, section=5/6/7`

```
Dashboard                                    /
── Cargo & Freight ──────────────────────────
QA & QC (PCS Cargo - Full)
  ├── รอชำระสินค้าเกิน 1 วัน
  │   ├── ที่ต้องดำเนินการ                   /delayedPaymentShop.php?s=1
  │   └── ประวัติการตามงาน                   /delayedPaymentShop.php
  ├── รอชำระค่านำเข้าเกิน 2 วัน
  ├── รายการยกเลิกออเดอร์
  ├── เครดิตเกินกำหนด
  ├── สั่งซื้อรอเกิน 10 นาที
  ├── สั่งซื้อรอร้านจีนส่งเกิน 2 วัน
  ├── รอเข้าโกดังจีนเกิน 2 วัน
  ├── กำลังมาไทยเกินกำหนด
  ├── สินค้าไม่มีเจ้าของ
  ├── เตรียมส่งเกินกำหนด
  ├── ไม่ติดต่อลูกค้าใหม่เกิน 2 วัน
  └── ย้ายพนักงานขายที่ดูแลลูกค้า
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

### 6. Accounting Manager
**File:** `CargoAndFreight/Accounting/AccountingManager.php`  
**Condition:** `companyType=1, department=4, section=8`

```
Dashboard                                    /
── Cargo ────────────────────────────────────
รายงานรับรู้รายได้ Cargo (Full)              [MODULE: acc]
  ├── รายรับ - รายจ่าย
  │   ├── ประวัติรายการ                      /acc-system.php
  │   ├── รายรับ
  │   └── รายจ่าย
  ├── รายการเติมเงิน                          /acc-topup.php
  ├── รายงานฝากสั่ง                           /acc-shop.php
  ├── ฝากนำเข้าสินค้า
  │   ├── ใบแจ้งหนี้                          /hs-forwarder-invoice.php
  │   ├── ประวัติใบเสร็จ                       /hs-receipt-forwarder.php
  │   └── ยอดทั้งหมด                          /acc-forwarder.php
  ├── ฝากชำระ/โอนหยวน                         /acc-payment.php
  ├── ถอนเงิน โอนโดยตรง                       /acc-withdraw.php
  └── คืนเงินเข้า Wallet
      ├── คืนเงินฝากสั่ง                      /acc-shop-refund.php
      └── คืนเงินฝากนำเข้า                    /acc-forwarder-refund.php
ระบบบัญชี Cargo                              /acc-system-cargo.php
── Freight ──────────────────────────────────
รายงานรับรู้รายได้ Freight                   [MODULE: freight-acc]
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

### 7. Accounting Staff
**File:** `CargoAndFreight/Accounting/AdminAccounting.php`  
**Condition:** `companyType=1, department=4, section=9`

```
Dashboard                                    /
── Cargo ────────────────────────────────────
รายงานรับรู้รายได้ Cargo (Limited)
  ├── รายการเติมเงิน                          /acc-topup.php
  ├── รายงานฝากสั่ง                           /acc-shop.php
  ├── ฝากนำเข้าสินค้า
  │   ├── ใบแจ้งหนี้                          /hs-forwarder-invoice.php
  │   └── ประวัติใบเสร็จ                       /hs-receipt-forwarder.php
  ├── ฝากชำระ/โอนหยวน                         /acc-payment.php
  └── ถอนเงิน โอนโดยตรง                       /acc-withdraw.php
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

### 8. Marketing Manager
**File:** `CargoAndFreight/Marketing/ManagerMarketing.php`  
**Condition:** `companyType=1, department=5, section=10`

```
Dashboard                                    /
── Cargo ────────────────────────────────────
จัดการลูกค้า (Full)                          [MODULE: user]
บริการฝากสั่งสินค้า                          [MODULE: purchasing]
บริการฝากนำเข้า                             [MODULE: forwarder]
บริการฝากโอน/ชำระ                           [MODULE: payment]
ออกรายงาน                                   [MODULE: report]
ตั้งค่าระบบ Cargo (QC + Marketing)
  ├── ประกาศหน้าแรก                          /notify/
  ├── Popup ประกาศลูกค้า                      /popup/
  └── ปรับคำใต้ช่องค้นหา                     /adjust-words-below-search/
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

### 9. Pricing
**File:** `CargoAndFreight/Marketing/Pricing.php`  
**Condition:** `companyType=1, department=5, section=11`

```
Dashboard                                    /
── Cargo ────────────────────────────────────
ตั้งค่าระบบ Cargo (Full)                     [MODULE: settings]
  ├── ทั่วไป                                 /settings/
  ├── ประกาศหน้าแรก                          /notify/
  ├── Popup ประกาศลูกค้า                      /popup/
  ├── อัตราค่าขนส่งสินค้า
  │   ├── ทั่วไป                             /rate/general/
  │   └── ลูกค้า VIP                          /rate-vip/
  ├── ประเภทสมาชิก VIP                        /settings-vip/
  └── ปรับคำใต้ช่องค้นหา                     /adjust-words-below-search/
ออกรายงาน                                   [MODULE: report]
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

### 10. Marketing / Creative
**File:** `CargoAndFreight/Marketing/MarketingORCreative.php`  
**Condition:** `companyType=1, department=5, section=12`

```
Dashboard                                    /
── Cargo ────────────────────────────────────
ตั้งค่าระบบ Cargo (QC + Marketing)
  ├── ประกาศหน้าแรก                          /notify/
  ├── Popup ประกาศลูกค้า                      /popup/
  └── ปรับคำใต้ช่องค้นหา                     /adjust-words-below-search/
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

### 11. Graphic / Editing
**File:** `CargoAndFreight/Marketing/GraphicOrEditing.php`  
**Condition:** `companyType=1, department=5, section=13`

```
Dashboard                                    /
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
  ├── เครื่องมือในการทำงาน
  ├── บันทึกเวลาเข้างาน (self)
  ├── รายชื่อพนักงาน
  └── ห้องประชุม
```

---

### 12. Sales All (Marketing Dept)
**File:** `CargoAndFreight/Marketing/SalesAll.php`  
**Condition:** `companyType=1, department=5, section=18`

```
Dashboard                                    /
── Cargo ────────────────────────────────────
กระเป๋าสตางค์                               [MODULE: wallet]
จัดการลูกค้า                                [MODULE: user]
บริการฝากสั่งสินค้า                          [MODULE: purchasing]
บริการฝากนำเข้า                             [MODULE: forwarder - Full]
บริการฝากโอน/ชำระ                           [MODULE: payment]
ออกรายงาน                                   [MODULE: report]
รายการเบิกเงิน (ค่าคอมมิชชั่น)
  ├── ค่าคอมมิชชั่นเซลล์
  │   ├── ประวัติรายการ                      /withdraw-commission-sale.php
  │   └── ทำรายการเบิกเงิน                   /withdraw-commission-sale.php?page=add
  └── คิดค่าคอมแบบใหม่                       /withdraw-commission-sale-new.php
── Settings (admin_mew / admin_fogus only) ──
  ├── ประกาศหน้าแรก                          /notify/
  └── Popup ประกาศลูกค้า                      /popup/
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
  ├── ตรวจสอบนิติบุคคล
  ├── การขนส่งไทย
  ├── เครื่องมือในการทำงาน
  ├── บันทึกเวลาเข้างาน (self)
  ├── รายชื่อพนักงาน
  └── ห้องประชุม
```

---

### 13. IT Frontend
**File:** `CargoAndFreight/ITDT/FrontEnd.php`  
**Condition:** `companyType=1, department=6, section=15`

```
Dashboard                                    /
── Cargo ────────────────────────────────────
[Full System Access - same as CEO for development]
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

### 14. IT Backend
**File:** `CargoAndFreight/ITDT/BackEnd.php`  
**Condition:** `companyType=1, department=6, section=16`

```
[Full System Access]
```

---

### 15. IT Fullstack
**File:** `CargoAndFreight/ITDT/FullStack.php`  
**Condition:** `companyType=1, department=6, section=17`

```
[Full System Access]
```

---

## CompanyType 2: Freight

---

### 16. Freight Sales Manager
**File:** `Freight/SalesManager.php`  
**Condition:** `companyType=2, department=1, section=1`

```
Dashboard                                    /
── Freight ──────────────────────────────────
จัดการลูกค้า Freight                         [MODULE: freight-user]
รายงานรับรู้รายได้ Freight                   [MODULE: freight-acc]
ออกรายงาน
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

### 17. Freight Sales
**File:** `Freight/Sales.php`  
**Condition:** `companyType=2, department=1, section=2`

```
Dashboard                                    /
── Freight ──────────────────────────────────
จัดการลูกค้า Freight                         [MODULE: freight-user]
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

### 18. Export Manager
**File:** `Freight/FreightExport/ManagerExport.php`  
**Condition:** `companyType=2, department=2, section=3`

```
Dashboard                                    /
── Freight - Export ─────────────────────────
[Full Export Operations Access]
จัดการลูกค้า Freight
รายงานรับรู้รายได้ Freight
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

### 19. CS / Doc Export
**File:** `Freight/FreightExport/CSOrDocExport.php`  
**Condition:** `companyType=2, department=2, section=4`

```
Dashboard                                    /
── Freight - Export ─────────────────────────
[Export CS Operations]
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

### 20. Shipping Doc Export
**File:** `Freight/FreightExport/ShippingDocExport.php`  
**Condition:** `companyType=2, department=2, section=5`

```
Dashboard                                    /
── Freight - Export ─────────────────────────
[Export Shipping Document Operations]
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

### 21. Shipping Clearance (Export)
**File:** `Freight/FreightExport/ShippingClearance.php`  
**Condition:** `companyType=2, department=2, section=6`

```
Dashboard                                    /
── Freight - Export ─────────────────────────
[Export Clearance Operations]
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

### 22. Shipping Clearance (Import & Export)
**File:** `Freight/FreightExport/ShippingClearanceImportAndExport.php`  
**Condition:** `companyType=2, department=2, section=7`

```
Dashboard                                    /
── Freight ──────────────────────────────────
[Both Import & Export Clearance Access]
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

### 23. Messenger (Export Dept)
**File:** `Freight/FreightExport/Messenger.php`  
**Condition:** `companyType=2, department=2, section=8`

```
Dashboard                                    /
── Freight - Export ─────────────────────────
[Messenger/Delivery Operations]
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

### 24. Import Manager
**File:** `Freight/FreightImport/ManagerImport.php`  
**Condition:** `companyType=2, department=3, section=9`

```
Dashboard                                    /
── Freight - Import ─────────────────────────
[Full Import Operations Access]
จัดการลูกค้า Freight
รายงานรับรู้รายได้ Freight
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

### 25. CS & Doc Import
**File:** `Freight/FreightImport/CSAndDocImport.php`  
**Condition:** `companyType=2, department=3, section=10`

```
Dashboard                                    /
── Freight - Import ─────────────────────────
[Import CS Operations]
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

### 26. Shipping Doc Import
**File:** `Freight/FreightImport/ShippingDocImport.php`  
**Condition:** `companyType=2, department=3, section=11`

```
Dashboard                                    /
── Freight - Import ─────────────────────────
[Import Shipping Document Operations]
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

### 27. Shipping Clearance (Import)
**File:** `Freight/FreightImport/ShippingClearanceImport.php`  
**Condition:** `companyType=2, department=3, section=12`

```
Dashboard                                    /
── Freight - Import ─────────────────────────
[Import Clearance Operations]
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

### 28. Messenger (Import Dept)
**File:** `Freight/FreightImport/Messenger.php`  
**Condition:** `companyType=2, department=3, section=14`

```
Dashboard                                    /
── Freight - Import ─────────────────────────
[Messenger/Delivery Operations]
── Learning ─────────────────────────────────
── Extension ────────────────────────────────
```

---

## CompanyType 3: Cargo

---

### 29. Cargo Sales Manager
**File:** `Cargo/SaleCargo/SalesManager.php`  
**Condition:** `companyType=3, department=1, section=1`

> ไฟล์ว่าง — ใช้เมนูเหมือน Sales แต่มีสิทธิ์อนุมัติเพิ่ม

```
[Same as Cargo Sales + additional approval rights]
```

---

### 30. Cargo Sales
**File:** `Cargo/SaleCargo/Sales.php`  
**Condition:** `companyType=3, department=1, section=2`

```
หน้าหลัก                                    /

── Cargo ────────────────────────────────────
กระเป๋าสตางค์                               [MODULE: wallet]
  ├── เป๋าตังทั้งหมด                          /wallet/
  ├── จ่ายแทนลูกค้า                          /pay-users.php
  ├── ประวัติรายการ                           /wallet/history/
  ├── รายการถอนเงิน                          /wallet/withdraw/
  ├── รายการเติมเงิน                          /wallet/deposit/
  └── เพิ่มรายการเติมเงิน                     /wallet/add/

ระบบจัดการลูกค้า
  ├── ค้นหารหัสสมาชิก                        /users-search.php
  ├── สมาชิก VIP                             /users/vip/
  ├── สมาชิก SVIP                            /users/svip/
  ├── สมาชิกนิติบุคคล                        /users/corporation/
  ├── สมาชิกเครดิต                           /users/credit/
  └── สมาชิกคิดค่าเทียบ                      /users/comparison/

บริการฝากสั่งสินค้า                          [MODULE: purchasing]
  ├── ค้นหาฝากสั่งซื้อ                       /shop-search.php
  ├── รายการสั่งสินค้าทั้งหมด                 /shops/
  ├── รอดำเนินการ                            /shops/?q=1
  ├── รถเข็นสินค้า                           /cart/
  ├── เพิ่มสินค้าในรถเข็น                     /cart/add/
  └── หมายเหตุฝากสั่ง                        /forwarder-action.php?action=NoteShop

บริการฝากนำเข้า (Sales View)
  ├── ค้นหารายการนำเข้า                      /forwarder-search.php
  ├── ค้นหาแบบหลายรายการ                    /forwarder-search-muti.php
  ├── รายการนำเข้า
  │   ├── รายการทั้งหมด                      /forwarder/
  │   ├── รอเข้าโกดังจีน                     /forwarder/?q=1
  │   └── เพิ่มรายการนำเข้า                  /forwarder/add/
  ├── CargoCenter (New)
  │   ├── Dashboard                         /api-forwarder-cn.php?page=dashboard
  │   └── API SM/แทรค (Real Time)           /api-forwarder-cn.php?page=APICheckSM
  ├── หมายเหตุนำเข้า                         /forwarder-action.php?action=Note
  ├── รายงานตู้สินค้า                        /report-cnt.php
  ├── ประวัติเข้าโกดังไทย                    /forwarder-import-warehouse/
  ├── มอบงานคนขับรถ                          /forwarder-driver.php
  └── รวมบิลสินค้า                           /forwarder-bill.php

บริการฝากโอน/ชำระ                           [MODULE: payment]
  ├── รายการฝากชำระ                          /payment/
  └── เพิ่มรายการ                            /payment/add/

ออกรายงาน                                   [MODULE: report - Full]

รายการเบิกเงิน
  ├── ค่าคอมมิชชั่นเซลล์
  │   ├── ประวัติรายการ                      /withdraw-commission-sale.php
  │   └── ทำรายการเบิกเงิน                   /withdraw-commission-sale.php?page=add
  └── คิดค่าคอมแบบใหม่                       /withdraw-commission-sale-new.php

── Settings (admin_mew/admin_fogus only) ────
  ├── ประกาศหน้าแรก                          /notify/
  └── Popup ประกาศลูกค้า                      /popup/

── Learning ─────────────────────────────────
  ├── ระเบียบและสัญญา
  ├── โปรแกรมฝึกอบรม
  ├── ข่าวสาร
  └── ข้อกำหนดการใช้งาน

── Extension ────────────────────────────────
  ├── ตรวจสอบนิติบุคคล
  ├── การขนส่งไทย
  ├── เครื่องมือในการทำงาน
  ├── บันทึกเวลาเข้างาน (self)
  ├── รายชื่อพนักงาน
  ├── ห้องประชุม
  └── ประวัติการใช้งาน
```

---

### 31. CS Purchasing
**File:** `Cargo/CSPurchasing/CSPurchasing.php`  
**Condition:** `companyType=3, department=2, section=3 หรือ 4`

> ทีม CS ที่ดูแลการสั่งซื้อจากจีน + ล่ามจีน

```
หน้าหลัก                                    /

── Cargo ────────────────────────────────────
ค้นหารหัสสมาชิก                             /users-search.php

บริการฝากสั่งสินค้า                          [MODULE: purchasing]
  ├── ค้นหาฝากสั่งซื้อ                       /shop-search.php
  ├── รายการสั่งสินค้าทั้งหมด                 /shops/
  ├── รอดำเนินการ                            /shops/?q=1
  ├── รถเข็นสินค้า                           /cart/
  ├── เพิ่มสินค้าในรถเข็น                     /cart/add/
  └── หมายเหตุฝากสั่ง                        /forwarder-action.php?action=NoteShop

บริการฝากนำเข้า (CS View)
  ├── ค้นหารายการนำเข้า                      /forwarder-search.php
  ├── รายการนำเข้า
  │   ├── รายการทั้งหมด                      /forwarder/
  │   ├── รอเข้าโกดังจีน                     /forwarder/?q=1
  │   └── เพิ่มรายการนำเข้า                  /forwarder/add/
  └── หมายเหตุนำเข้า                         /forwarder-action.php?action=Note

บริการฝากโอน/ชำระ
  ├── รายการฝากชำระ                          /payment/
  └── เพิ่มรายการ                            /payment/add/

รายการเบิกเงิน (ค่าคอมมิชชั่นล่ามจีน)
  ├── ค่าคอมมิชชั่นล่ามจีน
  │   ├── อนุมัติรายการ                      /withdraw-commission-interpreter.php?q=1
  │   └── ประวัติรายการ                      /withdraw-commission-interpreter.php
  └── คิดค่าคอมแบบใหม่                       /withdraw-commission-interpreter-new.php

── Learning ─────────────────────────────────
── Extension ────────────────────────────────
  ├── การขนส่งไทย
  ├── เครื่องมือในการทำงาน
  ├── บันทึกเวลาเข้างาน (self)
  ├── รายชื่อพนักงาน
  ├── ห้องประชุม
  └── ประวัติการใช้งาน
```

---

### 32. Warehouse Manager
**File:** `Cargo/Warehouse/Managerwarehouse.php`  
**Condition:** `companyType=3, department=3, section=5`

> ไฟล์ว่าง — ใช้เมนูเหมือน Warehouse Staff + สิทธิ์จัดการเพิ่ม

```
[Same as Warehouse Staff + full management access]
```

---

### 33. Warehouse Staff
**File:** `Cargo/Warehouse/Warehouse.php`  
**Condition:** `companyType=3, department=3, section=6`

```
หน้าหลัก                                    /

── Cargo ────────────────────────────────────
ค้นหารหัสสมาชิก                             /users-search.php

กระเป๋าสตางค์                               [MODULE: wallet]
  ├── เป๋าตังทั้งหมด                          /wallet/
  ├── จ่ายแทนลูกค้า                          /pay-users.php
  ├── ประวัติรายการ                           /wallet/history/
  ├── รายการถอนเงิน                          /wallet/withdraw/
  ├── รายการเติมเงิน                          /wallet/deposit/
  └── เพิ่มรายการเติมเงิน                     /wallet/add/

บริการฝากสั่งสินค้า                          [MODULE: purchasing]

บริการฝากนำเข้า (Warehouse View)
  ├── ค้นหารายการนำเข้า                      /forwarder-search.php
  ├── ค้นหาแบบหลายรายการ                    /forwarder-search-muti.php
  ├── รายการนำเข้าทั้งหมด                    /forwarder/
  ├── ประวัติเข้าโกดังไทย                    /forwarder-import-warehouse/
  ├── รายการเตรียมส่ง                        /forwarder/?q=6
  ├── มอบงานคนขับรถ                          /forwarder-driver.php
  ├── รวมบิลสินค้า                           /forwarder-bill.php
  ├── ประวัติใบเสร็จ/ส่งของ                   /hs-receipt-forwarder.php
  └── เพิ่มรายการนำเข้า                      /forwarder/add/
  [+ Upload Sheet submenu]

งานที่ต้องส่ง                               /forwarder-driver-w.php
ประวัติงาน                                  /forwarder-driver.php

ค้นหารายการฝากนำเข้า (Barcode)
  ├── ด้วยเครื่องสแกน                        /barcode-d-all/
  └── ด้วยกล้อง                              /barcode-c-all/

สแกนบาร์โค้ด
  ├── ค้นหารายการฝากนำเข้า
  │   ├── ด้วยเครื่องสแกน                    /barcode-d-all/
  │   └── ด้วยกล้อง                          /barcode-c-all/
  ├── บันทึกสินค้าเข้าโกดัง                  /barcode-d-import/
  ├── ค้นหาสินค้าเตรียมส่ง
  │   ├── ด้วยเครื่องสแกน                    /barcode-d-prepare/
  │   └── ด้วยกล้อง                          /barcode-c-prepare/
  └── สแกนจากหน้ากล่อง
      ├── ด้วยเครื่องสแกน                    /barcode-d-from/
      └── ด้วยกล้อง                          /barcode-c-from/

หมายเหตุฝากสั่ง                             /forwarder-action.php?action=NoteShop
หมายเหตุนำเข้า                              /forwarder-action.php?action=Note

ออกรายงาน
  └── รายงานคนขับรถ                          /report-driver-2023.php

── Learning ─────────────────────────────────
── Extension ────────────────────────────────
  ├── การขนส่งไทย
  ├── เครื่องมือในการทำงาน
  ├── บันทึกเวลาเข้างาน (self)
  ├── รายชื่อพนักงาน
  ├── ห้องประชุม
  └── ประวัติการใช้งาน
```

---

### 34. Driver
**File:** `Cargo/Warehouse/Driver.php`  
**Condition:** `companyType=3, department=3, section=7`

```
หน้าหลัก                                    /

── Cargo ────────────────────────────────────
งานที่ต้องส่ง                               /forwarder-driver-w.php
ประวัติงาน                                  /forwarder-driver.php

ค้นหารายการฝากนำเข้า
  ├── ด้วยเครื่องสแกน                        /barcode-d-all/
  └── ด้วยกล้อง                              /barcode-c-all/

หมายเหตุฝากสั่ง                             /forwarder-action.php?action=NoteShop
หมายเหตุนำเข้า                              /forwarder-action.php?action=Note

ออกรายงาน
  └── รายงานคนขับรถ                          /report-driver-2023.php

── Learning ─────────────────────────────────
── Extension ────────────────────────────────
  ├── การขนส่งไทย
  ├── เครื่องมือในการทำงาน
  ├── บันทึกเวลาเข้างาน (self)
  ├── รายชื่อพนักงาน
  ├── ห้องประชุม
  └── ประวัติการใช้งาน
```

---

## Shared Menu Modules (OOP Components)

เมนูที่ใช้ร่วมกันหลาย role ผ่าน `require_once`

### MODULE: wallet (menu-wallet.php)
```
กระเป๋าสตางค์
  ├── เป๋าตังทั้งหมด                          /wallet/
  ├── จ่ายแทนลูกค้า                          /pay-users.php
  ├── ประวัติรายการ                           /wallet/history/
  ├── รายการถอนเงิน [badge]                  /wallet/withdraw/
  ├── รายการเติมเงิน [badge]                 /wallet/deposit/
  └── เพิ่มรายการเติมเงิน                     /wallet/add/
```

### MODULE: purchasing (menu-purchasing.php)
```
บริการฝากสั่งสินค้า [badge: pending]
  ├── ค้นหาฝากสั่งซื้อ                       /shop-search.php
  ├── รายการสั่งสินค้าทั้งหมด                 /shops/
  ├── รอดำเนินการ [badge]                    /shops/?q=1
  ├── รถเข็นสินค้า                           /cart/
  ├── เพิ่มสินค้าในรถเข็น                     /cart/add/
  └── หมายเหตุฝากสั่ง [badge]               /forwarder-action.php?action=NoteShop
```

### MODULE: forwarder (menu-forwarder.php)
```
บริการฝากนำเข้า [badge]
  ├── ค้นหารายการนำเข้า                      /forwarder-search.php
  ├── ค้นหาแบบหลายรายการ                    /forwarder-search-muti.php
  ├── รายการนำเข้า [badge]
  │   ├── รายการทั้งหมด                      /forwarder/
  │   ├── รายการเตรียมส่ง [badge]            /forwarder/?q=6
  │   ├── รายการนำเข้าเครดิต                 /forwarder/?q=c
  │   └── เพิ่มรายการนำเข้า                  /forwarder/add/
  ├── หมายเหตุนำเข้า [badge]                 /forwarder-action.php?action=Note
  ├── Upload Sheet                           → submenu
  ├── เช็คต้นทุนตู้ Sheet                    /check-sang-cost.php
  ├── รายงานตู้สินค้า                        /report-cnt.php
  ├── ประวัติเข้าโกดังไทย [badge]            /forwarder-import-warehouse/
  ├── มอบงานคนขับรถ [badge]                  /forwarder-driver.php
  ├── รวมบิลสินค้า                           /forwarder-bill.php
  └── สแกนบาร์โค้ด                          → submenu
```

### MODULE: payment (menu-payment.php)
```
บริการฝากโอน/ชำระ [badge]
  ├── รายการฝากชำระ [badge]                  /payment/
  └── เพิ่มรายการ                            /payment/add/
```

### MODULE: report (menu-report.php)
```
ออกรายงาน
  ├── ฝากสั่งซื้อ
  │   ├── ข้อมูลทั่วไป                       /report-shops/
  │   └── รวมตามรหัสลูกค้า                   /report-shop-group-by-user.php
  ├── ฝากนำเข้า
  │   └── ข้อมูลทั่วไป                       /report-forwarder/
  ├── ฝากโอน
  │   └── ข้อมูลทั่วไป                       /report-payments/
  ├── ยอดพนักงานขาย                           /report-sale-new.php
  ├── ยอดรวมทุกบริการ                         /report-user-all.php
  ├── ยอดขายรวมตามรหัส                        /report-sales-group-by-user.php
  ├── รายงานคนขับรถ                           /report-driver-2023.php
  ├── การเข้าถึงเว็บไซต์
  │   ├── การเข้าถึงเว็บไซต์                  /report-system.php
  │   ├── ยอดการใช้ API จีน                   /report-api-china.php
  │   └── ยอดการค้นหาสินค้า                  /report-user-search.php
  ├── รายงานโปรโมชัน
  │   ├── Surveyนี้ โอเคมั๊ย                 /report-pro-survey202306.php
  │   ├── 3 Year Anniversary                 /report-pro-3-year-anniversary.php
  │   └── Oh My Ghost                        /report-pro-oh-my-ghost.php
  ├── ยอดการใช้ SMS                            /report-api-sms.php
  └── รายงาน SMS OTP
      ├── ลูกค้าสมัครใหม่ OTP ไม่ผ่าน        /report-otp-not-pass.php
      └── ลูกค้ายืนยัน OTP แล้ว              /report-otp-success.php
```

### MODULE: acc (menu-acc.php)
```
รายงานรับรู้รายได้ Cargo
  ├── รายรับ - รายจ่าย
  │   ├── ประวัติรายการ                      /acc-system.php
  │   ├── รายรับ
  │   └── รายจ่าย
  ├── รายการเติมเงิน                          /acc-topup.php
  ├── รายงานฝากสั่ง                           /acc-shop.php
  ├── ฝากนำเข้าสินค้า
  │   ├── ใบแจ้งหนี้                          /hs-forwarder-invoice.php
  │   ├── ประวัติใบเสร็จ                       /hs-receipt-forwarder.php
  │   └── ยอดทั้งหมด                          /acc-forwarder.php
  ├── ฝากชำระ/โอนหยวน                         /acc-payment.php
  ├── ถอนเงิน โอนโดยตรง                       /acc-withdraw.php
  └── คืนเงินเข้า Wallet
      ├── คืนเงินฝากสั่ง                      /acc-shop-refund.php
      └── คืนเงินฝากนำเข้า                    /acc-forwarder-refund.php
ระบบบัญชี Cargo                              /acc-system-cargo.php
```

### MODULE: settings (menu-settings.php)
```
ตั้งค่าระบบ Cargo
  ├── ทั่วไป                                 /settings/
  ├── ประกาศหน้าแรก                          /notify/
  ├── Popup ประกาศลูกค้า                      /popup/
  ├── อัตราค่าขนส่งสินค้า
  │   ├── ทั่วไป                             /rate/general/
  │   └── ลูกค้า VIP                          /rate-vip/
  ├── ประเภทสมาชิก VIP                        /settings-vip/
  └── ปรับคำใต้ช่องค้นหา                     /adjust-words-below-search/
```

### MODULE: Learning
```
ระเบียบและสัญญา                              /regulations-contracts/
โปรแกรมฝึกอบรม                              /training-programs/
ข่าวสาร                                     /news-feed/
ข้อกำหนดการใช้งาน                            /terms-of-service/
```

### MODULE: Extension
```
ตรวจสอบนิติบุคคล                             /check-juristic/
การขนส่งไทย                                 /thai-transport/
เครื่องมือในการทำงาน                         /work-tools/
บันทึกเวลาเข้างาน                            /time-attendance/
รายชื่อพนักงาน                              /all-employees/
ห้องประชุม                                   /meeting-room-booking/
ประวัติการใช้งาน                             /history/
```

---

## Route Map ทุก URL

| URL Path | ฟังก์ชัน |
|---|---|
| `/` หรือ `/index.php` | Dashboard |
| `/index.php?c=all` | Dashboard All |
| `/index.php?c=freight` | Dashboard Freight |
| `/index.php?c=cargo` | Dashboard Cargo |
| `/users-search.php` | ค้นหารหัสสมาชิก |
| `/users/all/` | สมาชิกทั้งหมด |
| `/users/general/` | สมาชิกทั่วไป |
| `/users/vip/` | สมาชิก VIP |
| `/users/svip/` | สมาชิก SVIP |
| `/users/corporation/` | สมาชิกนิติบุคคล |
| `/users/credit/` | สมาชิกเครดิต |
| `/users/comparison/` | สมาชิกคิดค่าเทียบ |
| `/wallet/` | กระเป๋าสตางค์ทั้งหมด |
| `/wallet/history/` | ประวัติรายการ wallet |
| `/wallet/withdraw/` | รายการถอนเงิน |
| `/wallet/deposit/` | รายการเติมเงิน |
| `/wallet/add/` | เพิ่มรายการเติมเงิน |
| `/pay-users.php` | จ่ายแทนลูกค้า |
| `/shops/` | รายการสั่งสินค้าทั้งหมด |
| `/shops/?q=1` | รอดำเนินการ |
| `/shop-search.php` | ค้นหาฝากสั่งซื้อ |
| `/cart/` | รถเข็นสินค้า |
| `/cart/add/` | เพิ่มสินค้าในรถเข็น |
| `/forwarder/` | รายการนำเข้าทั้งหมด |
| `/forwarder/?q=1` | รอเข้าโกดังจีน |
| `/forwarder/?q=6` | รายการเตรียมส่ง |
| `/forwarder/?q=c` | รายการนำเข้าเครดิต |
| `/forwarder/add/` | เพิ่มรายการนำเข้า |
| `/forwarder-search.php` | ค้นหารายการนำเข้า |
| `/forwarder-search-muti.php` | ค้นหาแบบหลายรายการ |
| `/forwarder-action.php?action=Note` | หมายเหตุนำเข้า |
| `/forwarder-action.php?action=NoteShop` | หมายเหตุฝากสั่ง |
| `/forwarder-import-warehouse/` | ประวัติเข้าโกดังไทย |
| `/forwarder-driver.php` | มอบงานคนขับรถ |
| `/forwarder-driver-w.php` | งานที่ต้องส่ง (Driver) |
| `/forwarder-bill.php` | รวมบิลสินค้า |
| `/payment/` | รายการฝากชำระ |
| `/payment/add/` | เพิ่มรายการฝากชำระ |
| `/report-shops/` | รายงานฝากสั่ง |
| `/report-shop-group-by-user.php` | รายงานรวมตามรหัสลูกค้า |
| `/report-forwarder/` | รายงานฝากนำเข้า |
| `/report-payments/` | รายงานฝากโอน |
| `/report-sale-new.php` | ยอดพนักงานขาย |
| `/report-user-all.php` | ยอดรวมทุกบริการ |
| `/report-cnt.php` | รายงานตู้สินค้า |
| `/report-driver-2023.php` | รายงานคนขับรถ |
| `/report-system.php` | การเข้าถึงเว็บไซต์ |
| `/report-api-china.php` | ยอดการใช้ API จีน |
| `/report-user-search.php` | ยอดการค้นหาสินค้า |
| `/report-api-sms.php` | ยอดการใช้ SMS |
| `/report-otp-not-pass.php` | ลูกค้า OTP ไม่ผ่าน |
| `/report-otp-success.php` | ลูกค้ายืนยัน OTP แล้ว |
| `/acc-system.php` | รายรับ-รายจ่าย |
| `/acc-topup.php` | รายการเติมเงิน (ACC) |
| `/acc-shop.php` | รายงานฝากสั่ง (ACC) |
| `/acc-forwarder.php` | ฝากนำเข้ายอดทั้งหมด |
| `/acc-payment.php` | ฝากชำระ/โอนหยวน |
| `/acc-withdraw.php` | ถอนเงิน โอนโดยตรง |
| `/acc-shop-refund.php` | คืนเงินฝากสั่ง |
| `/acc-forwarder-refund.php` | คืนเงินฝากนำเข้า |
| `/acc-system-cargo.php` | ระบบบัญชี Cargo |
| `/hs-forwarder-invoice.php` | ใบแจ้งหนี้ |
| `/hs-receipt-forwarder.php` | ประวัติใบเสร็จ |
| `/settings/` | ตั้งค่าทั่วไป |
| `/notify/` | ประกาศหน้าแรก |
| `/popup/` | Popup ประกาศลูกค้า |
| `/rate/general/` | อัตราค่าขนส่งทั่วไป |
| `/rate-vip/` | อัตราค่าขนส่ง VIP |
| `/settings-vip/` | ประเภทสมาชิก VIP |
| `/adjust-words-below-search/` | ปรับคำใต้ช่องค้นหา |
| `/check-sang-cost.php` | เช็คต้นทุนตู้ Sheet |
| `/barcode-d-all/` | ค้นหาด้วยเครื่องสแกน |
| `/barcode-c-all/` | ค้นหาด้วยกล้อง |
| `/barcode-d-import/` | บันทึกสินค้าเข้าโกดัง |
| `/barcode-d-prepare/` | ค้นหาเตรียมส่ง (scanner) |
| `/barcode-c-prepare/` | ค้นหาเตรียมส่ง (camera) |
| `/barcode-d-from/` | สแกนจากหน้ากล่อง (scanner) |
| `/barcode-c-from/` | สแกนจากหน้ากล่อง (camera) |
| `/withdraw-commission-sale.php` | ค่าคอมมิชชั่นเซลล์ |
| `/withdraw-commission-sale.php?page=add` | ทำรายการเบิกเงินเซลล์ |
| `/withdraw-commission-sale-new.php` | คิดค่าคอมแบบใหม่ (เซลล์) |
| `/withdraw-commission-interpreter.php` | ค่าคอมมิชชั่นล่ามจีน |
| `/withdraw-commission-interpreter-new.php` | คิดค่าคอมแบบใหม่ (ล่าม) |
| `/cnt-hs/` | ค่าตู้สินค้า |
| `/cnt-hs/?q=1` | อนุมัติค่าตู้ |
| `/freight-th/` | ค่าขนส่งไทย |
| `/freight-th/?q=1` | อนุมัติค่าขนส่งไทย |
| `/report-user-sales-history/` | ประวัติจ่ายเงินลูกค้าตัวแทน |
| `/report-user-sales-history/?s=2` | อนุมัติรายการเบิกเงินตัวแทน |
| `/report-user-sales/THADAVIP/` | ตัวแทน THADA.VIP |
| `/report-user-sales/SINVIP/` | ตัวแทน SIN.VIP |
| `/report-user-sales/OOAEOMVIP/` | ตัวแทน OOAEOM.VIP |
| `/report-user-sales/SWAN/` | ตัวแทน SWAN |
| `/admin-table.php` | ตารางพนักงาน |
| `/admin-acc.php` | บัญชีธนาคารพนักงาน |
| `/organization-chart.php` | ผังองค์กรแบบภาพ |
| `/organization-table.php` | ผังองค์กรแบบตาราง |
| `/time-attendance-system.php` | แดชบอร์ดการเข้างาน |
| `/disbursement-of-expenses/` | ลงเบิกค่าใช้จ่าย |
| `/stock-used-organization/` | สต๊อกของใช้ในองค์กร |
| `/contact-list-outsider.php` | รายชื่อติดต่อบุคคลภายนอก |
| `/organization-tell.php` | เบอร์โทรในองค์กร |
| `/organization-email.php` | อีเมลในองค์กร |
| `/organization-line.php` | ไลน์ในองค์กร |
| `/organization-wechat.php` | WeChat ในองค์กร |
| `/organization-domainname.php` | โดเมนเนม ขององค์กร |
| `/delayedPaymentShop.php` | QA: รอชำระสินค้า |
| `/delayedPaymentForwarder.php` | QA: รอชำระค่านำเข้า |
| `/orderCancellationList.php` | QA: ยกเลิกออเดอร์ |
| `/creditOverdueForwarder.php` | QA: เครดิตเกินกำหนด |
| `/shopS1Over10Min.php` | QA: สั่งซื้อรอเกิน 10 นาที |
| `/chineseShopDelay.php` | QA: ร้านจีนส่งช้า |
| `/delayedWarehouseChineseEntry.php` | QA: รอเข้าโกดังจีนช้า |
| `/thaiDeliveryDelay.php` | QA: มาไทยเกินกำหนด |
| `/ownerlessProducts.php` | QA: สินค้าไม่มีเจ้าของ |
| `/shippingPrepOverdue.php` | QA: เตรียมส่งเกินกำหนด |
| `/newClientFollowUpDelay.php` | QA: ไม่ติดต่อลูกค้าใหม่ |
| `/transferSalesCustomers.php` | QA: ย้ายพนักงานขาย |
| `/api-forwarder-cn.php` | CargoCenter API |
| `/check-juristic/` | ตรวจสอบนิติบุคคล |
| `/meeting-room-booking/` | ห้องประชุม |

---

*เอกสารนี้ compile จาก `left-menu.php` + ไฟล์ OOP ทั้งหมดใน `include/pages/left-menu/`*  
*ใช้เป็น reference สำหรับ build sidebar ใน Next.js 14 (App Router)*

