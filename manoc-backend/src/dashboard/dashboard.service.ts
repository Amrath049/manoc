import { Injectable } from '@nestjs/common';
import {
  EnquiryStatus,
  OrderStatus,
  ProductionStatus,
  UserRole,
} from '../common/enums/domain.enums';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview() {
    const fourteenDaysAgo = new Date();
    fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 13);
    fourteenDaysAgo.setHours(0, 0, 0, 0);

    const [
      validOrders,
      allRecentOrders,
      pendingEnquiriesCount,
      pendingEnquiriesList,
      productionGrouped,
      activeVariants,
      customerCount,
    ] = await Promise.all([
      this.prisma.order.findMany({
        where: {
          status: { notIn: [OrderStatus.CANCELLED, OrderStatus.RETURNED] },
        },
        select: { id: true, total: true, createdAt: true },
      }),
      this.prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: {
          id: true,
          orderNumber: true,
          status: true,
          paymentStatus: true,
          fulfillmentStatus: true,
          total: true,
          createdAt: true,
          customer: { select: { id: true, name: true } },
          items: { select: { productNameSnapshot: true, quantity: true }, take: 1 },
        },
      }),
      this.prisma.enquiry.count({
        where: {
          status: {
            in: [
              EnquiryStatus.SUBMITTED,
              EnquiryStatus.UNDER_REVIEW,
              EnquiryStatus.NEEDS_INFORMATION,
              EnquiryStatus.QUOTATION_SENT,
            ],
          },
        },
      }),
      this.prisma.enquiry.findMany({
        where: {
          status: {
            in: [
              EnquiryStatus.SUBMITTED,
              EnquiryStatus.UNDER_REVIEW,
              EnquiryStatus.NEEDS_INFORMATION,
            ],
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          enquiryNumber: true,
          enquiryType: true,
          status: true,
          contactName: true,
          createdAt: true,
          items: { select: { quantity: true, product: { select: { name: true } } } },
        },
      }),
      this.prisma.productionJob.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.productVariant.findMany({
        where: { isActive: true, product: { deletedAt: null } },
        select: {
          id: true,
          sku: true,
          stockQuantity: true,
          reservedQuantity: true,
          lowStockThreshold: true,
          product: { select: { name: true } },
        },
      }),
      this.prisma.user.count({
        where: { role: UserRole.CUSTOMER, isActive: true, deletedAt: null },
      }),
    ]);

    const totalRevenue = validOrders.reduce((s, o) => s + Number(o.total), 0);

    const chartMap = new Map<string, { date: string; revenue: number; orders: number }>();
    for (let i = 0; i < 14; i++) {
      const d = new Date(fourteenDaysAgo);
      d.setDate(fourteenDaysAgo.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      chartMap.set(iso, { date: iso, revenue: 0, orders: 0 });
    }
    for (const o of validOrders) {
      const iso = o.createdAt.toISOString().slice(0, 10);
      const bucket = chartMap.get(iso);
      if (bucket) {
        bucket.revenue += Number(o.total);
        bucket.orders += 1;
      }
    }

    const productionStages = [
      ProductionStatus.QUEUED,
      ProductionStatus.DESIGN_REVIEW,
      ProductionStatus.READY_FOR_PRINT,
      ProductionStatus.PRINTING,
      ProductionStatus.QUALITY_CHECK,
      ProductionStatus.COMPLETED,
    ];
    const prodCounts = Object.fromEntries(productionStages.map((s) => [s, 0])) as Record<
      string,
      number
    >;
    for (const row of productionGrouped) {
      prodCounts[row.status] = row._count._all;
    }

    const inProductionCount = productionStages
      .filter((s) => s !== ProductionStatus.COMPLETED)
      .reduce((s, st) => s + (prodCounts[st] ?? 0), 0);

    const lowStockItems = activeVariants
      .map((v) => ({
        id: v.id,
        sku: v.sku,
        productName: v.product.name,
        availableStock: Math.max(0, v.stockQuantity - v.reservedQuantity),
        lowStockThreshold: v.lowStockThreshold,
      }))
      .filter((v) => v.availableStock <= v.lowStockThreshold)
      .sort((a, b) => a.availableStock - b.availableStock);

    return {
      kpis: {
        totalRevenue,
        totalOrders: validOrders.length,
        pendingEnquiries: pendingEnquiriesCount,
        inProductionCount,
        lowStockCount: lowStockItems.length,
        activeCustomers: customerCount,
      },
      chartSeries: Array.from(chartMap.values()),
      productionSummary: prodCounts,
      recentOrders: allRecentOrders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        status: o.status,
        paymentStatus: o.paymentStatus,
        fulfillmentStatus: o.fulfillmentStatus,
        total: Number(o.total),
        customerName: o.customer.name,
        primaryItem: o.items[0]?.productNameSnapshot ?? 'Order item',
        createdAt: o.createdAt,
      })),
      pendingEnquiries: pendingEnquiriesList,
      lowStockItems: lowStockItems.slice(0, 8),
    };
  }
}
