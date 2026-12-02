'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Package,
  Search,
  Phone,
  Mail,
  MapPin,
  Loader2,
  CheckCircle,
  Truck,
  Clock,
  XCircle,
  RefreshCw,
  Plus,
  Pencil,
  Trash2,
  DollarSign,
  Settings,
  Image as ImageIcon,
  ExternalLink,
  Smartphone,
  Wallet,
  Building2,
  CheckCircle2,
  Tag,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  fetchAdminOrdersAction,
  updateOrderStatusAction,
  createOrderAction,
  editOrderAction,
  deleteOrderAction,
  getCodShippingFeeAction,
  updateCodShippingFeeAction,
} from './actions';

type OrderStatus = 'pending' | 'confirmed' | 'on_its_way' | 'delivered' | 'cancelled';

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Shipping Fee state
  const [globalFee, setGlobalFee] = useState<number>(5.99);
  const [savingFee, setSavingFee] = useState(false);
  const [isFeeModalOpen, setIsFeeModalOpen] = useState(false);

  // Modals state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Active edit target
  const [editingOrder, setEditingOrder] = useState<any | null>(null);

  // Payment Proof Modal State
  const [isProofModalOpen, setIsProofModalOpen] = useState(false);
  const [activeProof, setActiveProof] = useState<{
    orderNumber: string;
    proofUrl: string;
    transactionId?: string;
    senderName?: string;
    paymentMethod?: string;
    timestamp?: string;
    customerName?: string;
    totalAmount?: number;
    couponCode?: string;
    discountAmount?: number;
    orderId: string;
  } | null>(null);

  // Form State for Create/Edit
  const [formData, setFormData] = useState({
    orderNumber: '',
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    shippingAddress: '',
    city: '',
    postalCode: '',
    paymentMethod: 'Cash App',
    status: 'pending' as OrderStatus,
    itemName: 'Semaglutide (GLP-1)',
    itemSize: '5mg',
    itemQuantity: 1,
    itemPrice: 75,
    shippingFee: 5.99,
    totalAmount: 80.99,
  });

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await fetchAdminOrdersAction();
      setOrders(res.orders || []);
      if (res.currentShippingFee !== undefined) {
        setGlobalFee(res.currentShippingFee);
      }
    } catch (err) {
      console.error('Failed to load orders', err);
      toast.error('Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  // Update Global Shipping Fee
  const handleUpdateGlobalFee = async () => {
    setSavingFee(true);
    try {
      const res = await updateCodShippingFeeAction(globalFee);
      if (res.success) {
        toast.success(`Global Shipping Fee updated to $${globalFee.toFixed(2)}!`);
        setIsFeeModalOpen(false);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update Shipping Fee');
    } finally {
      setSavingFee(false);
    }
  };

  // Reset Create Form
  const openCreateModal = () => {
    setFormData({
      orderNumber: `XFP-${Math.floor(100000 + Math.random() * 900000)}`,
      customerName: '',
      customerEmail: '',
      customerPhone: '',
      shippingAddress: '',
      city: '',
      postalCode: '',
      paymentMethod: 'Cash App',
      status: 'pending',
      itemName: 'Semaglutide (GLP-1)',
      itemSize: '5mg',
      itemQuantity: 1,
      itemPrice: 75,
      shippingFee: globalFee,
      totalAmount: 75 + globalFee,
    });
    setIsCreateOpen(true);
  };

  // Pre-fill Edit Form
  const openEditModal = (order: any) => {
    setEditingOrder(order);
    const orderFee = order.shipping_fee ?? globalFee;
    setFormData({
      orderNumber: order.order_number || order.id,
      customerName: order.customer_name || '',
      customerEmail: order.customer_email || '',
      customerPhone: order.customer_phone || '',
      shippingAddress: order.shipping_address || '',
      city: order.city || '',
      postalCode: order.postal_code || '',
      paymentMethod: order.payment_method || 'Cash App',
      status: (order.status as OrderStatus) || 'pending',
      itemName: order.order_items?.[0]?.item_name || 'Research Peptide',
      itemSize: order.order_items?.[0]?.size || 'Standard',
      itemQuantity: order.order_items?.[0]?.quantity || 1,
      itemPrice: order.order_items?.[0]?.price || 0,
      shippingFee: orderFee,
      totalAmount: Number(order.total_amount) || 0,
    });
    setIsEditOpen(true);
  };

  // Open Proof Viewer Modal
  const openProofModal = (order: any) => {
    setActiveProof({
      orderNumber: order.order_number || order.id,
      proofUrl: order.payment_proof_url,
      transactionId: order.transaction_id,
      senderName: order.sender_name,
      paymentMethod: order.payment_method,
      timestamp: order.payment_proof_timestamp,
      customerName: order.customer_name,
      totalAmount: Number(order.total_amount),
      couponCode: order.coupon_code || undefined,
      discountAmount: Number(order.discount_amount) || 0,
      orderId: order.id,
    });
    setIsProofModalOpen(true);
  };

  // Create Order Submit
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const payload = {
        orderNumber: formData.orderNumber,
        customerName: formData.customerName,
        customerEmail: formData.customerEmail,
        customerPhone: formData.customerPhone,
        shippingAddress: formData.shippingAddress,
        city: formData.city,
        postalCode: formData.postalCode,
        paymentMethod: formData.paymentMethod || 'Cash App',
        status: formData.status,
        shippingFee: Number(formData.shippingFee),
        totalAmount: Number(formData.totalAmount) || (Number(formData.itemPrice) * Number(formData.itemQuantity) + Number(formData.shippingFee)),
        items: [
          {
            name: formData.itemName,
            size: formData.itemSize,
            quantity: Number(formData.itemQuantity),
            price: Number(formData.itemPrice),
          },
        ],
      };

      const res = await createOrderAction(payload);
      if (res.success) {
        toast.success(`Order ${payload.orderNumber} created successfully! Customer notified.`);
        setIsCreateOpen(false);
        await loadOrders();
      } else {
        toast.error(res.error || 'Failed to create order');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Error creating order');
    } finally {
      setSubmitting(false);
    }
  };

  // Edit Order Submit
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    setSubmitting(true);

    try {
      const payload = {
        customerName: formData.customerName,
        customerEmail: formData.customerEmail,
        customerPhone: formData.customerPhone,
        shippingAddress: formData.shippingAddress,
        city: formData.city,
        postalCode: formData.postalCode,
        paymentMethod: formData.paymentMethod,
        status: formData.status,
        shippingFee: Number(formData.shippingFee),
        totalAmount: Number(formData.totalAmount),
      };

      const res = await editOrderAction(editingOrder.id, payload);
      if (res.success) {
        toast.success('Order details updated successfully!');
        setIsEditOpen(false);
        await loadOrders();
      } else {
        toast.error(res.error || 'Failed to update order');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Error updating order');
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Order Handler
  const handleDeleteOrder = async (orderId: string, orderNumber: string) => {
    if (!window.confirm(`Are you sure you want to delete order ${orderNumber}? This action cannot be undone.`)) {
      return;
    }

    setUpdatingId(orderId);
    try {
      const res = await deleteOrderAction(orderId);
      if (res.success) {
        toast.success(`Order ${orderNumber} deleted successfully.`);
        setOrders((prev) => prev.filter((o) => o.id !== orderId && o.order_number !== orderId));
      } else {
        toast.error(res.error || 'Failed to delete order');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Error deleting order');
    } finally {
      setUpdatingId(null);
    }
  };

  // Status Change Handler
  const handleStatusChange = async (orderId: string, newStatus: OrderStatus) => {
    setUpdatingId(orderId);
    try {
      const res = await updateOrderStatusAction(orderId, newStatus);
      if (res.success) {
        toast.success(`Order status updated to ${newStatus.toUpperCase().replace(/_/g, ' ')}. Customer notified!`);
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
        );
        if (activeProof && activeProof.orderId === orderId) {
          setIsProofModalOpen(false);
        }
      } else {
        toast.error(res.error || 'Failed to update order status');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Error updating status');
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredOrders = orders.filter((order) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (order.order_number || '').toLowerCase().includes(q) ||
      (order.customer_name || '').toLowerCase().includes(q) ||
      (order.customer_email || '').toLowerCase().includes(q) ||
      (order.customer_phone || '').toLowerCase().includes(q) ||
      (order.payment_method || '').toLowerCase().includes(q) ||
      (order.transaction_id || '').toLowerCase().includes(q) ||
      (order.coupon_code || '').toLowerCase().includes(q)
    );
  });

  const getStatusBadge = (status: string) => {
    switch (status.toLowerCase()) {
      case 'pending':
        return {
          label: 'Pending Verification',
          color: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
          icon: <Clock className="w-3.5 h-3.5" />,
        };
      case 'confirmed':
        return {
          label: 'Confirmed',
          color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
          icon: <CheckCircle className="w-3.5 h-3.5" />,
        };
      case 'on_its_way':
        return {
          label: 'On Its Way',
          color: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
          icon: <Truck className="w-3.5 h-3.5" />,
        };
      case 'delivered':
        return {
          label: 'Delivered',
          color: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
          icon: <CheckCircle className="w-3.5 h-3.5" />,
        };
      case 'cancelled':
        return {
          label: 'Cancelled',
          color: 'bg-red-500/10 text-red-400 border-red-500/20',
          icon: <XCircle className="w-3.5 h-3.5" />,
        };
      default:
        return {
          label: status,
          color: 'bg-muted text-muted-foreground border-border',
          icon: null,
        };
    }
  };

  const getPaymentBadge = (method: string) => {
    const m = (method || '').toLowerCase();
    if (m.includes('cash app') || m.includes('cashapp')) {
      return {
        label: 'Cash App',
        color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
        icon: <Smartphone className="w-3.5 h-3.5" />,
      };
    }
    if (m.includes('venmo')) {
      return {
        label: 'Venmo',
        color: 'bg-sky-500/10 text-sky-400 border-sky-500/30',
        icon: <Wallet className="w-3.5 h-3.5" />,
      };
    }
    if (m.includes('zelle')) {
      return {
        label: 'Zelle',
        color: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
        icon: <Building2 className="w-3.5 h-3.5" />,
      };
    }
    return {
      label: method || 'Direct Pay',
      color: 'bg-accent/10 text-accent border-accent/30',
      icon: <DollarSign className="w-3.5 h-3.5" />,
    };
  };

  return (
    <div className="space-y-8">
      {/* Top Header & Search & Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-wide">Customer Orders & Payment Verification</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Review payment screenshots, verify P2P transfers (Cash App, Venmo, Zelle), and confirm orders.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          <Button
            onClick={() => setIsFeeModalOpen(true)}
            variant="outline"
            className="border-accent/40 text-accent hover:bg-accent/10 gap-2 font-semibold text-xs"
          >
            <Settings className="w-4 h-4" /> Global Delivery Fee: ${globalFee.toFixed(2)}
          </Button>

          <Button onClick={openCreateModal} className="bg-primary text-white hover:bg-primary/90 gap-2 text-xs">
            <Plus className="w-4 h-4" /> Create Manual Order
          </Button>

          <Button onClick={loadOrders} variant="outline" size="sm" className="border-border gap-2 text-xs">
            <RefreshCw className="w-4 h-4" /> Refresh
          </Button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative w-full">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search order #, customer name, email, coupon code (e.g. WELCOME10), payment method, transaction ID..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="bg-background border border-border rounded-lg pl-9 pr-4 py-2 text-sm text-white focus:outline-none focus:border-accent w-full"
        />
      </div>

      {/* Orders List Container */}
      <Card className="bg-card border-border">
        <CardContent className="p-0">
          {loading ? (
            <div className="p-12 text-center text-muted-foreground flex items-center justify-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-accent" /> Loading customer orders...
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="p-16 text-center text-muted-foreground flex flex-col items-center">
              <Package className="w-12 h-12 mb-4 opacity-30 text-accent" />
              <p className="text-lg font-medium text-foreground">No orders found</p>
              <p className="text-xs text-muted-foreground mt-1">Place an order on checkout or click "+ Create Manual Order" to get started.</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filteredOrders.map((order) => {
                const badge = getStatusBadge(order.status || 'pending');
                const paymentBadge = getPaymentBadge(order.payment_method || 'Cash App');
                const isUpdating = updatingId === order.id;
                const hasProof = Boolean(order.payment_proof_url);
                const couponCode = order.coupon_code || null;
                const discountAmount = Number(order.discount_amount || 0);
                const itemsSubtotal = (order.order_items || []).reduce(
                  (sum: number, it: any) => sum + Number(it.price || 0) * Number(it.quantity || 1),
                  0
                );
                const orderShippingFee = order.shipping_fee !== undefined && order.shipping_fee !== null ? Number(order.shipping_fee) : globalFee;

                return (
                  <div key={order.id} className="p-6 hover:bg-white/[0.01] transition-colors space-y-4">
                    {/* Header Row */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5 mb-1">
                          <span className="font-mono text-base font-bold text-white">
                            {order.order_number || `XFP-${order.id.substring(0, 8)}`}
                          </span>

                          <span className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold border ${badge.color}`}>
                            {badge.icon}
                            {badge.label}
                          </span>

                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${paymentBadge.color}`}>
                            {paymentBadge.icon}
                            {paymentBadge.label}
                          </span>

                          {(couponCode || discountAmount > 0) && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                              <Tag className="w-3 h-3" />
                              {couponCode || 'PROMO'}
                              {discountAmount > 0 ? ` (-$${discountAmount.toFixed(2)})` : ''}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Placed on: {new Date(order.created_at || Date.now()).toLocaleString()}
                        </p>
                      </div>

                      {/* Action Buttons & Status Dropdown */}
                      <div className="flex items-center flex-wrap gap-2.5">
                        {/* Verify & Confirm Quick Action Button */}
                        {order.status === 'pending' && (
                          <Button
                            onClick={() => handleStatusChange(order.id, 'confirmed')}
                            disabled={isUpdating}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white h-8 text-xs font-bold gap-1.5 shadow-md shadow-emerald-900/30"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Verify & Confirm
                          </Button>
                        )}

                        {/* View Proof Button */}
                        {hasProof && (
                          <Button
                            onClick={() => openProofModal(order)}
                            variant="outline"
                            size="sm"
                            className="h-8 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 gap-1.5 text-xs font-semibold"
                          >
                            <ImageIcon className="w-3.5 h-3.5" /> View Payment Proof
                          </Button>
                        )}

                        <div className="flex items-center gap-1.5">
                          <select
                            disabled={isUpdating}
                            value={order.status || 'pending'}
                            onChange={(e) => handleStatusChange(order.id, e.target.value as OrderStatus)}
                            className="bg-background border border-accent/40 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white focus:outline-none focus:ring-1 focus:ring-accent cursor-pointer disabled:opacity-50"
                          >
                            <option value="pending">PENDING (Verification)</option>
                            <option value="confirmed">CONFIRMED (Processing)</option>
                            <option value="on_its_way">ON ITS WAY (Dispatched)</option>
                            <option value="delivered">DELIVERED (Completed)</option>
                            <option value="cancelled">CANCELLED</option>
                          </select>
                        </div>

                        <Button
                          onClick={() => openEditModal(order)}
                          variant="outline"
                          size="sm"
                          className="h-8 border-border hover:border-accent hover:text-accent gap-1 text-xs"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </Button>

                        <Button
                          onClick={() => handleDeleteOrder(order.id, order.order_number || order.id)}
                          variant="outline"
                          size="sm"
                          className="h-8 border-red-500/30 text-red-400 hover:bg-red-500/10 gap-1 text-xs"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>

                        {isUpdating && <Loader2 className="w-4 h-4 animate-spin text-accent" />}
                      </div>
                    </div>

                    {/* Customer & Address Details */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-border/50 text-xs">
                      <div className="space-y-1">
                        <span className="text-muted-foreground font-semibold uppercase text-[10px]">Customer Info</span>
                        <p className="text-foreground font-semibold text-sm">{order.customer_name || 'Guest'}</p>
                        <p className="text-muted-foreground flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-accent shrink-0" /> {order.customer_email || 'No Email'}
                        </p>
                        <p className="text-muted-foreground flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-accent shrink-0" /> {order.customer_phone || 'No Phone'}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <span className="text-muted-foreground font-semibold uppercase text-[10px]">Delivery Address</span>
                        <p className="text-foreground flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                          <span>
                            {order.shipping_address || 'Address N/A'}<br />
                            {order.city} {order.postal_code}
                          </span>
                        </p>
                      </div>

                      <div className="space-y-1 text-left md:text-right">
                        <span className="text-muted-foreground font-semibold uppercase text-[10px]">Payment Summary</span>
                        <p className="text-accent font-bold text-base">${Number(order.total_amount || 0).toFixed(2)}</p>
                        {(couponCode || discountAmount > 0) && (
                          <p className="text-emerald-400 font-mono font-semibold text-[11px]">
                            Coupon {couponCode || 'PROMO'}: -${discountAmount.toFixed(2)}
                          </p>
                        )}
                        <p className="text-muted-foreground">
                          Method: <strong className="text-white">{order.payment_method || 'Direct Pay'}</strong>
                        </p>
                        {order.transaction_id && (
                          <p className="text-muted-foreground font-mono text-[11px]">
                            Ref/TxID: <span className="text-emerald-400 font-bold">{order.transaction_id}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Order Items */}
                    {order.order_items && order.order_items.length > 0 && (
                      <div className="bg-background/60 border border-border/60 rounded-lg p-3 text-xs space-y-1.5">
                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Ordered Items</span>
                        {order.order_items.map((item: any, idx: number) => (
                          <div key={item.id || idx} className="flex justify-between items-center text-muted-foreground">
                            <span>
                              <b className="text-foreground">{item.item_name || item.name}</b> ({item.size}) &times; {item.quantity}
                            </span>
                            <span className="font-semibold text-accent">${(Number(item.price) * item.quantity).toFixed(2)}</span>
                          </div>
                        ))}
                        {(couponCode || discountAmount > 0) && (
                          <div className="pt-2 mt-1 border-t border-border/50 space-y-1 text-[11px]">
                            <div className="flex justify-between text-muted-foreground">
                              <span>Items Subtotal</span>
                              <span className="font-mono">${itemsSubtotal.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-emerald-400 font-semibold">
                              <span className="flex items-center gap-1">
                                <Tag className="w-3 h-3" /> Discount ({couponCode || 'PROMO'})
                              </span>
                              <span className="font-mono">-${discountAmount.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-muted-foreground">
                              <span>Shipping Fee</span>
                              <span className="font-mono">+${orderShippingFee.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-foreground font-bold pt-1 border-t border-border/40">
                              <span>Final Total Due</span>
                              <span className="text-accent font-mono">${Number(order.total_amount || 0).toFixed(2)}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* PAYMENT PROOF MODAL VIEWER */}
      <Dialog open={isProofModalOpen} onOpenChange={setIsProofModalOpen}>
        <DialogContent className="sm:max-w-2xl bg-card border-border text-foreground">
          <DialogHeader>
            <DialogTitle className="text-xl font-display font-bold flex items-center justify-between">
              <span className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-emerald-400" /> Payment Screenshot Proof
              </span>
              <span className="font-mono text-sm text-accent">#{activeProof?.orderNumber}</span>
            </DialogTitle>
          </DialogHeader>

          {activeProof && (
            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-4 text-xs bg-background p-3 rounded-lg border border-border">
                <div>
                  <span className="text-muted-foreground block text-[10px] uppercase font-bold">Customer</span>
                  <strong className="text-white text-sm">{activeProof.customerName}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[10px] uppercase font-bold">Total Amount Due</span>
                  <strong className="text-accent text-sm">${activeProof.totalAmount?.toFixed(2)}</strong>
                  {(activeProof.couponCode || (activeProof.discountAmount && activeProof.discountAmount > 0)) && (
                    <span className="block text-[11px] text-emerald-400 font-mono font-semibold mt-0.5">
                      Coupon {activeProof.couponCode || 'PROMO'}: -${(activeProof.discountAmount || 0).toFixed(2)}
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-muted-foreground block text-[10px] uppercase font-bold">Payment Method</span>
                  <strong className="text-white">{activeProof.paymentMethod}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[10px] uppercase font-bold">Transaction / Ref ID</span>
                  <strong className="text-emerald-400 font-mono">{activeProof.transactionId || 'Not provided'}</strong>
                </div>
              </div>

              {/* Image Screenshot Box */}
              <div className="border border-border rounded-xl bg-background/80 overflow-hidden max-h-[420px] flex items-center justify-center p-2">
                {activeProof.proofUrl ? (
                  <img
                    src={activeProof.proofUrl}
                    alt="Payment Screenshot"
                    className="max-h-[400px] w-auto object-contain rounded-lg shadow-lg"
                  />
                ) : (
                  <div className="p-8 text-center text-muted-foreground text-xs">No screenshot image found.</div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2">
                {activeProof.proofUrl && (
                  <a
                    href={activeProof.proofUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-accent hover:underline inline-flex items-center gap-1.5 font-medium"
                  >
                    Open Full Image in New Tab <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}

                <div className="flex items-center gap-3 ml-auto">
                  <Button variant="outline" onClick={() => setIsProofModalOpen(false)}>
                    Close
                  </Button>
                  <Button
                    onClick={() => handleStatusChange(activeProof.orderId, 'confirmed')}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Approve & Confirm Order
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* UPDATE GLOBAL SHIPPING FEE MODAL */}
      <Dialog open={isFeeModalOpen} onOpenChange={setIsFeeModalOpen}>
        <DialogContent className="sm:max-w-md bg-card border-border text-foreground">
          <DialogHeader>
            <DialogTitle className="text-xl font-display font-bold flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-accent" /> Shipping Fee Settings
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <p className="text-xs text-muted-foreground leading-relaxed">
              Set the default delivery shipping charge applied dynamically to all new orders during checkout.
            </p>
            <div className="space-y-2">
              <Label htmlFor="globalFeeInput">Shipping Charge ($)</Label>
              <Input
                id="globalFeeInput"
                type="number"
                step="0.01"
                value={globalFee}
                onChange={(e) => setGlobalFee(Number(e.target.value))}
                className="bg-background text-lg font-bold text-accent"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setIsFeeModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleUpdateGlobalFee} disabled={savingFee} className="bg-primary text-white">
                {savingFee ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Shipping Fee'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* CREATE ORDER MODAL */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-xl bg-card border-border text-foreground">
          <DialogHeader>
            <DialogTitle className="text-2xl font-display font-bold">Create Manual Order</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateSubmit} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="orderNumber">Order Number</Label>
                <Input
                  id="orderNumber"
                  value={formData.orderNumber}
                  onChange={(e) => setFormData({ ...formData, orderNumber: e.target.value })}
                  required
                  className="bg-background font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="status">Initial Status</Label>
                <select
                  id="status"
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value as OrderStatus })}
                  className="w-full bg-background border border-border rounded-md px-3 py-2 text-sm text-foreground focus:outline-none focus:border-accent"
                >
                  <option value="pending">PENDING (Verification)</option>
                  <option value="confirmed">CONFIRMED (Processing)</option>
                  <option value="on_its_way">ON ITS WAY (Dispatched)</option>
                  <option value="delivered">DELIVERED (Completed)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="customerName">Customer Name</Label>
                <Input
                  id="customerName"
                  value={formData.customerName}
                  onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                  required
                  placeholder="John Doe"
                  className="bg-background"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="customerPhone">Phone Number</Label>
                <Input
                  id="customerPhone"
                  value={formData.customerPhone}
                  onChange={(e) => setFormData({ ...formData, customerPhone: e.target.value })}
                  required
                  placeholder="+1 (555) 000-0000"
                  className="bg-background"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="customerEmail">Customer Email</Label>
                <Input
                  id="customerEmail"
                  type="email"
                  value={formData.customerEmail}
                  onChange={(e) => setFormData({ ...formData, customerEmail: e.target.value })}
                  required
                  placeholder="customer@example.com"
                  className="bg-background"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="paymentMethod">Payment Method</Label>
                <select
                  id="paymentMethod"
                  value={formData.paymentMethod}
                  onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                  className="w-full bg-background border border-border rounded-md px-3 py-2 text-sm text-foreground focus:outline-none focus:border-accent"
                >
                  <option value="Cash App">Cash App</option>
                  <option value="Venmo">Venmo</option>
                  <option value="Zelle">Zelle</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="shippingAddress">Shipping Address (US)</Label>
              <Input
                id="shippingAddress"
                value={formData.shippingAddress}
                onChange={(e) => setFormData({ ...formData, shippingAddress: e.target.value })}
                required
                placeholder="123 Science Way, Suite 400"
                className="bg-background"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="city">City & State</Label>
                <Input
                  id="city"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  required
                  placeholder="New York, NY"
                  className="bg-background"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="postalCode">ZIP Code</Label>
                <Input
                  id="postalCode"
                  value={formData.postalCode}
                  onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
                  required
                  placeholder="10001"
                  className="bg-background"
                />
              </div>
            </div>

            {/* Item & Shipping Fee Controls */}
            <div className="p-4 bg-background border border-border rounded-xl space-y-3">
              <Label className="text-xs font-bold uppercase tracking-wider text-accent">Order Item & Charges</Label>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2 space-y-1">
                  <Label htmlFor="itemName" className="text-xs">Product Name</Label>
                  <Input
                    id="itemName"
                    value={formData.itemName}
                    onChange={(e) => setFormData({ ...formData, itemName: e.target.value })}
                    required
                    className="bg-card text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="itemSize" className="text-xs">Size</Label>
                  <Input
                    id="itemSize"
                    value={formData.itemSize}
                    onChange={(e) => setFormData({ ...formData, itemSize: e.target.value })}
                    required
                    className="bg-card text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="itemPrice" className="text-xs">Price ($)</Label>
                  <Input
                    id="itemPrice"
                    type="number"
                    value={formData.itemPrice}
                    onChange={(e) => {
                      const p = Number(e.target.value);
                      setFormData({
                        ...formData,
                        itemPrice: p,
                        totalAmount: p * formData.itemQuantity + formData.shippingFee,
                      });
                    }}
                    required
                    className="bg-card text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="shippingFee" className="text-xs">Shipping Fee ($)</Label>
                  <Input
                    id="shippingFee"
                    type="number"
                    step="0.01"
                    value={formData.shippingFee}
                    onChange={(e) => {
                      const f = Number(e.target.value);
                      setFormData({
                        ...formData,
                        shippingFee: f,
                        totalAmount: formData.itemPrice * formData.itemQuantity + f,
                      });
                    }}
                    required
                    className="bg-card text-xs text-amber-400 font-semibold"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="totalAmount" className="text-xs">Total ($)</Label>
                  <Input
                    id="totalAmount"
                    type="number"
                    step="0.01"
                    value={formData.totalAmount}
                    onChange={(e) => setFormData({ ...formData, totalAmount: Number(e.target.value) })}
                    required
                    className="bg-card text-xs font-bold text-accent"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="bg-primary text-white">
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create Order & Notify Customer'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* EDIT ORDER MODAL */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-xl bg-card border-border text-foreground">
          <DialogHeader>
            <DialogTitle className="text-2xl font-display font-bold">Edit Order</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleEditSubmit} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="editCustomerName">Customer Name</Label>
                <Input
                  id="editCustomerName"
                  value={formData.customerName}
                  onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                  required
                  className="bg-background"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="editCustomerPhone">Phone Number</Label>
                <Input
                  id="editCustomerPhone"
                  value={formData.customerPhone}
                  onChange={(e) => setFormData({ ...formData, customerPhone: e.target.value })}
                  required
                  className="bg-background"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="editCustomerEmail">Customer Email</Label>
                <Input
                  id="editCustomerEmail"
                  type="email"
                  value={formData.customerEmail}
                  onChange={(e) => setFormData({ ...formData, customerEmail: e.target.value })}
                  required
                  className="bg-background"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="editPaymentMethod">Payment Method</Label>
                <select
                  id="editPaymentMethod"
                  value={formData.paymentMethod}
                  onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                  className="w-full bg-background border border-border rounded-md px-3 py-2 text-sm text-foreground focus:outline-none focus:border-accent"
                >
                  <option value="Cash App">Cash App</option>
                  <option value="Venmo">Venmo</option>
                  <option value="Zelle">Zelle</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="editShippingAddress">Shipping Address</Label>
              <Input
                id="editShippingAddress"
                value={formData.shippingAddress}
                onChange={(e) => setFormData({ ...formData, shippingAddress: e.target.value })}
                required
                className="bg-background"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="editCity">City</Label>
                <Input
                  id="editCity"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  required
                  className="bg-background"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="editPostalCode">Postal Code</Label>
                <Input
                  id="editPostalCode"
                  value={formData.postalCode}
                  onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
                  required
                  className="bg-background"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="editStatus">Status</Label>
                <select
                  id="editStatus"
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value as OrderStatus })}
                  className="w-full bg-background border border-border rounded-md px-3 py-2 text-sm text-foreground focus:outline-none focus:border-accent"
                >
                  <option value="pending">PENDING (Verification)</option>
                  <option value="confirmed">CONFIRMED (Processing)</option>
                  <option value="on_its_way">ON ITS WAY (Dispatched)</option>
                  <option value="delivered">DELIVERED (Completed)</option>
                  <option value="cancelled">CANCELLED</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="editTotalAmount">Total Amount ($)</Label>
                <Input
                  id="editTotalAmount"
                  type="number"
                  step="0.01"
                  value={formData.totalAmount}
                  onChange={(e) => setFormData({ ...formData, totalAmount: Number(e.target.value) })}
                  required
                  className="bg-background font-bold text-accent"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => setIsEditOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="bg-primary text-white">
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Changes'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
