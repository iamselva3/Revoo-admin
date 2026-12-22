import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  MapPin,
  Phone,
  RotateCcw,
  Search,
  ShieldCheck,
  Smartphone,
  Truck,
  User,
  AlertTriangle,
  Info,
  Sparkles,
  Star,
  Users,
  Check,
  Printer,
  X,
  Mail,
} from 'lucide-react';
import { apiClient } from '../../api/client';
import { BuybackRequest, DoorstepCheck, RequestStatus } from '../../types';
import { DoorstepChecksCard } from '../../components/doorstep/DoorstepCheckDetails';

export const RequestDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Active action modal
  const [activeModal, setActiveModal] = useState<
    'ASSIGN_COLLECTION' | 'UPDATE_COLLECTION' | 'INSPECTION' | 'FINAL_OFFER' | 'RECORD_PAYMENT' | 'INITIATE_RETURN' | null
  >(null);

  // Form states
  const [collectionStaff, setCollectionStaff] = useState('M. Senthil Murugan');
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [collectionDate, setCollectionDate] = useState(
    new Date(Date.now() + 24 * 3600 * 1000).toISOString().split('T')[0]
  );
  const [collectionSlot, setCollectionSlot] = useState('Morning (10:00 AM - 01:00 PM)');
  const [collectionNotes, setCollectionNotes] = useState('');

  // Inspection form
  const [inspDisplay, setInspDisplay] = useState('FLAWLESS');
  const [inspBody, setInspBody] = useState('MINOR_SIGNS_OF_USE');
  const [inspBattery, setInspBattery] = useState('EXCELLENT');
  const [screenFunctional, setScreenFunctional] = useState(true);
  const [touchFunctional, setTouchFunctional] = useState(true);
  const [camerasFunctional, setCamerasFunctional] = useState(true);
  const [biometricsFunctional, setBiometricsFunctional] = useState(true);
  const [discrepancyText, setDiscrepancyText] = useState('');
  const [suggestedOffer, setSuggestedOffer] = useState<number>(0);
  const [inspectorNotes, setInspectorNotes] = useState('');
  const [customerVisibleNotes, setCustomerVisibleNotes] = useState('');

  // Final offer form
  const [finalOfferAmount, setFinalOfferAmount] = useState<number>(0);
  const [offerExplanation, setOfferExplanation] = useState('');
  const [offerInternalNotes, setOfferInternalNotes] = useState('');

  // Payment form
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');

  // Return form
  const [returnStaff, setReturnStaff] = useState('Suresh Patel');
  const [returnTracking, setReturnTracking] = useState('');
  const [returnNotes, setReturnNotes] = useState('');
  const [manualStatus, setManualStatus] = useState<string>('SUBMITTED');
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [collectionInvoiceNotice, setCollectionInvoiceNotice] = useState<{
    invoiceNumber: string;
    sentTo: string | null;
  } | null>(null);

  const { data: request, isLoading, isError, refetch } = useQuery<BuybackRequest>({
    queryKey: ['admin-request-detail', id],
    queryFn: async () => {
      const res = await apiClient.get(`/requests/admin/${id}`);
      return res.data.data;
    },
  });

  // Checks by pickup partners at the customer's door (partner app); empty until a partner checks it
  const { data: doorstepChecks } = useQuery<DoorstepCheck[]>({
    queryKey: ['admin-request-doorstep-checks', id],
    queryFn: async () => {
      const res = await apiClient.get(`/partner/admin/requests/${id}/checks`);
      return res.data.data;
    },
    enabled: Boolean(id),
    retry: false,
  });

  useEffect(() => {
    if (request) {
      setManualStatus(request.status || 'SUBMITTED');
      setSuggestedOffer((request as any).doorstepCheck?.finalAmount || request.indicativeEstimate?.estimatedAmount || 0);
      setFinalOfferAmount((request as any).doorstepCheck?.finalAmount || request.indicativeEstimate?.estimatedAmount || 0);
      setPaymentAmount(
        request.activeOfferId?.finalOfferedAmount ||
        (request as any).doorstepCheck?.finalAmount ||
        request.indicativeEstimate?.estimatedAmount ||
        0
      );
      setReturnTracking(`RET-${request.requestNumber ? request.requestNumber.replace(/^REV-/i, 'GENIE-') : ''}`);
      if (request.scheduledPickupDate) {
        setCollectionDate(request.scheduledPickupDate);
      }
      if (request.preferredTimeWindow) {
        setCollectionSlot(request.preferredTimeWindow);
      }
      if (request.assignedCollector?.staffName) {
        setCollectionStaff(request.assignedCollector.staffName);
      }
      if (request.assignedCollector?.timeSlot) {
        setCollectionSlot(request.assignedCollector.timeSlot);
      }
    }
  }, [request]);

  const mutation = useMutation({
    mutationFn: async ({ endpoint, payload, method = 'post' }: { endpoint: string; payload: any; method?: string }) => {
      if (method === 'put') {
        return (await apiClient.put(endpoint, payload)).data;
      }
      return (await apiClient.post(endpoint, payload)).data;
    },
    onSuccess: (resData: any) => {
      queryClient.invalidateQueries({ queryKey: ['admin-request-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['admin-requests'] });
      queryClient.invalidateQueries({ queryKey: ['employee-collections'] });
      queryClient.invalidateQueries({ queryKey: ['admin-invoices'] });
      queryClient.invalidateQueries({ queryKey: ['admin-customer-detail'] });
      queryClient.invalidateQueries({ queryKey: ['admin-customer-logins'] });
      queryClient.invalidateQueries({ queryKey: ['admin-guest-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audits'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-analytics'] });
      if (resData?.invoiceNumber) {
        setCollectionInvoiceNotice({
          invoiceNumber: resData.invoiceNumber,
          sentTo: resData.invoiceSentTo ?? null,
        });
      }
      setActiveModal(null);
    },
  });

  const requestPincode = request?.pickupAddress?.pincode || '';
  const requestDistrict = request?.pickupAddress?.city || request?.pickupAddress?.state || '';

  const { data: staffRecommendations = [], isLoading: isStaffLoading } = useQuery({
    queryKey: ['staff-recommendations', requestPincode, requestDistrict],
    queryFn: async () => {
      const res = await apiClient.get('/employees/recommend', {
        params: {
          pincode: requestPincode,
          district: requestDistrict,
        },
      });
      return res.data?.data || [];
    },
    enabled: activeModal === 'ASSIGN_COLLECTION' && !!(requestPincode || requestDistrict),
  });

  const { data: allEmployees = [] } = useQuery({
    queryKey: ['admin-active-employees'],
    queryFn: async () => {
      const res = await apiClient.get('/employees', { params: { status: 'ACTIVE' } });
      return res.data?.data || [];
    },
    enabled: activeModal === 'ASSIGN_COLLECTION',
  });

  if (isError) {
    return <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-sm text-rose-700">Unable to load this request. <button type="button" onClick={() => refetch()} className="ml-2 underline font-semibold">Try again</button></div>;
  }

  if (isLoading || !request) {
    return <div className="p-12 text-center text-slate-500">Loading request dossier...</div>;
  }

  const handleAssignCollection = () => {
    const cleanName = collectionStaff.trim();
    const matchedEmp = selectedStaffId
      ? allEmployees.find((e: any) => e._id === selectedStaffId) || staffRecommendations.find((e: any) => e._id === selectedStaffId)
      : allEmployees.find((e: any) => e.fullName?.trim().toLowerCase() === cleanName.toLowerCase());
    mutation.mutate({
      endpoint: `/requests/admin/${id}/assign-collection`,
      payload: {
        collectorStaffId: matchedEmp?._id || selectedStaffId || undefined,
        collectorStaffName: cleanName,
        scheduledDate: collectionDate,
        timeSlot: collectionSlot,
        notes: collectionNotes,
      },
    });
  };

  const handleUpdateCollectionStatus = (newStatus: string) => {
    mutation.mutate({
      endpoint: `/requests/admin/${id}/collection-status`,
      method: 'put',
      payload: { status: newStatus, notes: collectionNotes || `Status updated to ${newStatus}` },
    });
  };

  const handleSubmitInspection = () => {
    const discrepancies = discrepancyText.split('\n').filter((d) => d.trim().length > 0);
    mutation.mutate({
      endpoint: `/requests/admin/${id}/inspection`,
      payload: {
        actualCondition: {
          displayCondition: inspDisplay,
          bodyCondition: inspBody,
          batteryHealth: inspBattery,
          functionalFaults: request.declaredCondition?.functionalFaults || {},
          hasOriginalBox: request.declaredCondition?.hasOriginalBox ?? false,
          hasOriginalCharger: request.declaredCondition?.hasOriginalCharger ?? false,
          screenFunctional,
          touchFunctional,
          camerasFunctional,
          biometricsFunctional,
        },
        discrepancies,
        suggestedOfferAmount: suggestedOffer,
        internalInspectionNotes: inspectorNotes,
        customerVisibleNotes,
      },
    });
  };

  const handleGenerateFinalOffer = () => {
    mutation.mutate({
      endpoint: `/requests/admin/${id}/final-offer`,
      payload: {
        finalOfferedAmount: finalOfferAmount,
        valuationExplanation: offerExplanation || 'Inspection completed. Condition verified and adjusted.',
        internalNotes: offerInternalNotes,
        validityDays: 7,
      },
    });
  };

  const handleRecordPayment = () => {
    mutation.mutate({
      endpoint: `/requests/admin/${id}/payments`,
      payload: {
        amount: paymentAmount,
        paymentMethod,
        paymentReference,
        notes: paymentNotes,
      },
    });
  };

  const handleInitiateReturn = () => {
    mutation.mutate({
      endpoint: `/requests/admin/${id}/returns`,
      payload: {
        assignedStaffName: returnStaff,
        trackingReference: returnTracking,
        notes: returnNotes,
      },
    });
  };

  const handleCompleteReturn = () => {
    mutation.mutate({
      endpoint: `/requests/admin/${id}/complete-return`,
      method: 'put',
      payload: {},
    });
  };

  const hasNoWarrantyDeduction = Boolean(
    request.indicativeEstimate?.breakdown?.some((b) =>
      b.component?.toLowerCase().includes('no valid warranty')
    )
  );
  const isEffectiveWarrantyValid =
    Boolean(request.declaredCondition?.basicQuestions?.hasValidWarranty) &&
    request.declaredCondition?.hasValidBill !== false &&
    !hasNoWarrantyDeduction;
  const visibleSummaryGroups = (request.declaredCondition?.summary || []).filter(
    (g: any) => g.title !== 'Warranty' || isEffectiveWarrantyValid
  );

  const displayRequestNumber = request.requestNumber ? request.requestNumber.replace(/^REV-/i, 'GENIE-') : '';
  const invoiceNumber = `GENIE-INV-${displayRequestNumber.replace(/^GENIE-/i, '')}`;
  const latestAgreedCheck = doorstepChecks?.find((c) => c.outcome === 'AGREED');
  const finalizedAmount =
    request.paymentId?.amount ??
    latestAgreedCheck?.finalAmount ??
    (request as any).doorstepCheck?.finalAmount ??
    request.activeOfferId?.finalOfferedAmount ??
    request.indicativeEstimate?.estimatedAmount ??
    0;
  const customerEmail = request.customerDetails?.email || (request.userId as any)?.email || '';
  const canPrintInvoice =
    request.status === 'RECEIVED_BY_PARTNER' ||
    request.status === 'COLLECTED' ||
    request.status === 'RECEIVED_AT_INSPECTION_CENTRE' ||
    request.status === 'UNDER_INSPECTION' ||
    request.status === 'OFFER_ACCEPTED' ||
    request.status === 'PAYMENT_COMPLETED' ||
    (request as any).doorstepCheck?.outcome === 'AGREED';

  const handlePrintInvoice = () => {
    document.body.classList.add('printing-invoice');
    const cleanup = () => {
      document.body.classList.remove('printing-invoice');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1500);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Back and Status Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <button
          onClick={() => navigate('/requests')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Requests
        </button>

        <div className="flex items-center gap-3">
          {canPrintInvoice && (
            <button
              type="button"
              onClick={() => setShowInvoiceModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-xs"
            >
              <Printer className="w-3.5 h-3.5 text-purple-600" /> View / Print Invoice
            </button>
          )}
          <span className="text-xs text-slate-500">Current Status:</span>
          <span
            className={`px-3 py-1 text-xs font-bold rounded-full uppercase tracking-wider ${request.status === 'RECEIVED_BY_PARTNER'
                ? 'bg-teal-700 text-white'
                : 'bg-slate-900 text-white'
              }`}
          >
            {request.status === 'RECEIVED_BY_PARTNER'
              ? 'RECEIVED BY PARTNER · DEAL CLOSED'
              : (request.status || 'SUBMITTED').replace(/_/g, ' ')}
          </span>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Device & Valuation Summary */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs font-mono font-bold text-slate-400">
                  {request.requestNumber ? request.requestNumber.replace(/^REV-/i, 'GENIE-') : ''}
                </span>
                <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
                  {request.deviceDetails?.brandName} {request.deviceDetails?.modelName}
                </h2>
                <span className="inline-block px-2 py-0.5 mt-1 text-xs font-semibold rounded bg-slate-100 text-slate-700">
                  Storage: {request.deviceDetails?.storageCapacity || 'Standard'}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                  Indicative Estimate
                </span>
                <span className="text-2xl font-black text-revoo-700 font-mono">
                  ₹{request.indicativeEstimate?.estimatedAmount?.toLocaleString('en-IN') || 0}
                </span>
              </div>
            </div>

            {/* Condition Overview Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-slate-100 text-xs">
              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Display & Touch</span>
                <span className="font-semibold text-slate-800 block capitalize">
                  {(
                    request.declaredCondition?.displayCondition ||
                    request.declaredCondition?.screenDisplayCondition ||
                    'Good / Working'
                  )
                    .replace(/_/g, ' ')
                    .toLowerCase()}
                </span>
                {request.declaredCondition?.touchGlassCondition && (
                  <span className="text-[10px] text-slate-500 block mt-0.5 capitalize">
                    {request.declaredCondition.touchGlassCondition.replace(/_/g, ' ').toLowerCase()}
                  </span>
                )}
              </div>
              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Body & Frame</span>
                <span className="font-semibold text-slate-800 block capitalize">
                  {(
                    request.declaredCondition?.bodyCondition ||
                    request.declaredCondition?.backPanelCondition ||
                    'Flawless / Normal'
                  )
                    .replace(/_/g, ' ')
                    .toLowerCase()}
                </span>
                {request.declaredCondition?.sidePanelCondition && (
                  <span className="text-[10px] text-slate-500 block mt-0.5 capitalize">
                    Sides: {request.declaredCondition.sidePanelCondition.replace(/_/g, ' ').toLowerCase()}
                  </span>
                )}
              </div>
              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Battery</span>
                <span className="font-semibold text-slate-800 block">
                  {request.declaredCondition?.batteryHealth ||
                    (request.declaredCondition?.hardwareFaults?.batteryHealthBelow83
                      ? 'Below 83%'
                      : 'Healthy (85%+)')}
                </span>
                <span className="text-[10px] text-slate-500 block mt-0.5">
                  {request.declaredCondition?.hardwareFaults?.batteryHealthBelow83
                    ? 'Battery health ≤ 83%'
                    : 'Good charge retention'}
                </span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Kit & Accessories</span>
                <div className="font-semibold text-slate-800 flex flex-wrap items-center gap-1.5 mt-0.5">
                  <span className={request.declaredCondition?.hasOriginalBox ? 'text-emerald-700' : 'text-slate-500'}>
                    {request.declaredCondition?.hasOriginalBox ? 'Box ✓' : 'No Box ✗'}
                  </span>
                  <span>•</span>
                  <span className={request.declaredCondition?.hasOriginalCharger ? 'text-emerald-700' : 'text-slate-500'}>
                    {request.declaredCondition?.hasOriginalCharger ? 'Charger ✓' : 'No Charger ✗'}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-1">
                  <span>Bill: {request.declaredCondition?.hasValidBill === false ? 'No Bill ✗' : 'Valid Bill ✓'}</span>
                  <span>•</span>
                  <span>{isEffectiveWarrantyValid ? 'In Warranty' : 'Out of Warranty'}</span>
                </div>
              </div>
            </div>

            {/* Estimate breakdown */}
            {request.indicativeEstimate?.breakdown && request.indicativeEstimate.breakdown.length > 0 && (
              <div className="mt-4 p-3 bg-slate-50 rounded-lg text-xs space-y-1.5 border border-slate-200/60">
                <span className="font-bold text-slate-700 block">Valuation Breakdown:</span>
                {request.indicativeEstimate.breakdown.map((b, idx) => (
                  <div key={idx} className="flex justify-between text-slate-600">
                    <span>{b.component} ({b.description})</span>
                    <span className={b.adjustment < 0 ? 'text-red-600 font-mono font-medium' : 'text-green-700 font-mono font-medium'}>
                      {b.adjustment > 0 ? `+₹${b.adjustment}` : `-₹${Math.abs(b.adjustment)}`}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* DOFY Condition Assessment Summary */}
            {visibleSummaryGroups.length > 0 && (
              <div className="mt-4 p-4 bg-slate-50 rounded-xl border border-slate-200/80 space-y-3">
                <span className="font-bold text-slate-800 text-xs block">Customer Condition Assessment (DOFY):</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {visibleSummaryGroups.map((g: any, i: number) => (
                    <div key={i} className="bg-white p-2.5 rounded-lg border border-slate-200/60 shadow-xs">
                      <p className="font-bold text-slate-700 text-[11px] mb-1">{g.title}:</p>
                      <ul className="list-disc pl-4 space-y-0.5 text-slate-600 text-[11px]">
                        {g.items?.map((item: string, j: number) => (
                          <li key={j}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Pickup partner's check at the door (partner app) */}
          {doorstepChecks && doorstepChecks.length > 0 && <DoorstepChecksCard checks={doorstepChecks} />}

          {/* Customer Declared Photos */}
          {request.photoUrls && request.photoUrls.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 mb-3">Customer Device Photographs</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {request.photoUrls.map((url, i) => (
                  <a
                    key={i}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="group block relative aspect-square rounded-lg overflow-hidden border border-slate-200 bg-slate-100"
                  >
                    <img src={url} alt={`Photo ${i + 1}`} className="w-full h-full object-cover group-hover:scale-105 transition" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Physical Inspection Dossier (if done) */}
          {request.inspectionId && (
            <div className="bg-white rounded-xl border border-purple-200 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Search className="w-5 h-5 text-purple-600" />
                  <h3 className="text-base font-bold text-slate-900">Physical Inspection Report</h3>
                </div>
                <span className="text-xs text-purple-700 font-semibold bg-purple-50 px-2.5 py-1 rounded-full border border-purple-200">
                  Inspector: {request.inspectionId.inspectorName}
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-3 bg-purple-50/50 rounded-lg border border-purple-100">
                  <span className="font-bold text-purple-900 block mb-1">Inspector Suggested Valuation:</span>
                  <span className="text-lg font-extrabold text-purple-700 font-mono">
                    ₹{request.inspectionId.suggestedOfferAmount.toLocaleString('en-IN')}
                  </span>
                </div>

                {request.inspectionId.discrepancies?.length > 0 && (
                  <div>
                    <span className="font-bold text-slate-700 block mb-1">Discrepancies vs Declared:</span>
                    <ul className="list-disc pl-5 text-slate-600 space-y-0.5">
                      {request.inspectionId.discrepancies.map((d: string, i: number) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {request.inspectionId.customerVisibleNotes && (
                  <div>
                    <span className="font-bold text-slate-700 block mb-1">Customer Visible Notes:</span>
                    <p className="text-slate-600 italic">"{request.inspectionId.customerVisibleNotes}"</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Active Final Offer & Decision */}
          {request.activeOfferId && (
            <div className="bg-white rounded-xl border border-amber-200 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-bold text-slate-900">Final Offer (v{request.activeOfferId.offerVersion})</h3>
                <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                  {request.activeOfferId.status}
                </span>
              </div>
              <div className="flex items-baseline justify-between mb-3">
                <span className="text-xs text-slate-500">Confirmed Purchase Offer:</span>
                <span className="text-2xl font-black text-slate-900 font-mono">
                  ₹{request.activeOfferId.finalOfferedAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <p className="text-xs text-slate-600 bg-amber-50/50 p-2.5 rounded border border-amber-100">
                <strong>Explanation:</strong> {request.activeOfferId.valuationExplanation}
              </p>
            </div>
          )}

          {/* Completed Payment Record */}
          {request.paymentId && (
            <div className="bg-white rounded-xl border border-emerald-200 p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-3 text-emerald-700">
                <CheckCircle2 className="w-5 h-5" />
                <h3 className="text-base font-bold text-slate-900">Payment Completed</h3>
              </div>
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-slate-500 block">Amount Paid:</span>
                  <span className="font-extrabold text-emerald-700 text-lg font-mono">
                    ₹{request.paymentId.amount.toLocaleString('en-IN')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Payment Method:</span>
                  <span className="font-semibold text-slate-800">{request.paymentId.paymentMethod}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Reference ID:</span>
                  <span className="font-mono text-slate-800 font-semibold">{request.paymentId.paymentReference}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Payment Date:</span>
                  <span className="text-slate-600">{new Date(request.paymentId.paidAt).toLocaleDateString('en-IN')}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Customer details, Actions & Timeline */}
        <div className="space-y-6">
          {/* Customer & Address Details */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm text-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <User className="w-4 h-4 text-slate-500" /> Customer Information
            </h3>
            <div className="space-y-1 text-slate-700">
              <p className="font-semibold text-slate-900">
                {request.customerDetails?.fullName || (request.userId as any)?.fullName || 'Customer'}
              </p>
              <p className="flex items-center gap-1 text-slate-600">
                <Phone className="w-3.5 h-3.5 text-slate-400" />{' '}
                {request.customerDetails?.phone || (request.userId as any)?.phone || 'N/A'}
              </p>
              {request.customerDetails?.alternatePhone && (
                <p className="flex items-center gap-1 text-slate-600">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />{' '}
                  <span>
                    {request.customerDetails.alternatePhone}{' '}
                    <span className="text-[10px] font-semibold uppercase text-slate-400">Alternative</span>
                  </span>
                </p>
              )}
              {(request.customerDetails?.email || (request.userId as any)?.email) && (
                <p className="text-slate-500">
                  {request.customerDetails?.email || (request.userId as any)?.email}
                </p>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100">
              <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-slate-400" /> Pickup Address
              </span>
              <p className="text-slate-800 leading-relaxed font-medium">
                {request.pickupAddress?.street ? `${request.pickupAddress.street}, ` : ''}
                {request.pickupAddress?.area ? `${request.pickupAddress.area}, ` : ''}
                {request.pickupAddress?.city || ''}, {request.pickupAddress?.state || ''} -{' '}
                {request.pickupAddress?.pincode || ''}
              </p>
              {request.pickupAddress?.landmark && (
                <p className="text-slate-500 mt-0.5">Landmark: {request.pickupAddress.landmark}</p>
              )}
            </div>

            {/* Scheduled Pickup Schedule */}
            {(request.scheduledPickupDate || request.preferredTimeWindow) && (
              <div className="pt-3 border-t border-slate-100">
                <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1 flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-slate-400" /> Customer Pickup Schedule
                </span>
                <div className="space-y-1">
                  {request.scheduledPickupDate && (
                    <p className="text-slate-800 font-semibold">
                      {new Date(request.scheduledPickupDate).toLocaleDateString('en-IN', {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </p>
                  )}
                  {request.preferredTimeWindow && (
                    <span className="inline-block px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-medium">
                      {request.preferredTimeWindow}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Payout Details */}
            {request.payoutDetails && (
              <div className="pt-3 border-t border-slate-100">
                <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1 flex items-center gap-1">
                  <CreditCard className="w-3 h-3 text-slate-400" /> Payout Mode Requested
                </span>
                <p className="text-slate-800 font-semibold">
                  {request.payoutDetails.method === 'INSTANT_CASH'
                    ? '💵 Instant Cash at Handover'
                    : request.payoutDetails.method === 'UPI'
                      ? `📱 UPI: ${request.payoutDetails.upiId || 'Provided at doorstep'}`
                      : `🏦 Bank: ${request.payoutDetails.bankName || ''} A/C ${request.payoutDetails.accountNumber || ''}`}
                </p>
              </div>
            )}

            {/* Assigned Executive */}
            {request.assignedCollector?.staffName && (
              <div className="pt-3 border-t border-slate-200 bg-amber-50/50 -mx-5 -mb-5 p-4 rounded-b-xl border-t">
                <span className="text-[10px] font-bold uppercase text-amber-800 block mb-1 flex items-center gap-1">
                  <Truck className="w-3 h-3 text-amber-700" /> Assigned Executive
                </span>
                <p className="font-bold text-slate-900">{request.assignedCollector.staffName}</p>
                {request.assignedCollector.scheduledDate && (
                  <p className="text-slate-600 text-[11px] mt-0.5">
                    {new Date(request.assignedCollector.scheduledDate).toLocaleDateString('en-IN')}{' '}
                    {request.assignedCollector.timeSlot ? `• ${request.assignedCollector.timeSlot}` : ''}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Operational Action Panel */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Operational Actions</h3>

            {mutation.isError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {(mutation.error as any)?.response?.data?.message || (mutation.error as any)?.message || 'Failed to update request.'}
              </div>
            )}

            {collectionInvoiceNotice && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1.5">
                <div className="font-bold flex items-center gap-1.5 text-emerald-800">
                  <Mail className="w-3.5 h-3.5" /> Marked as Collected · {collectionInvoiceNotice.invoiceNumber}
                </div>
                <p className="text-[11px] text-emerald-800/90">
                  {collectionInvoiceNotice.sentTo
                    ? `Printed invoice sent to ${collectionInvoiceNotice.sentTo} and Genie support.`
                    : 'No customer email on file — you can print or share the invoice below.'}
                </p>
                <button
                  type="button"
                  onClick={() => setShowInvoiceModal(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-700 hover:underline"
                >
                  <Printer className="w-3 h-3" /> Print / Preview Invoice
                </button>
              </div>
            )}

            {/* Action 0: Deal Closed by Partner -> Verify & Mark as Collected (Sends Customer Invoice) */}
            {request.status === 'RECEIVED_BY_PARTNER' && (
              <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-teal-800 block">
                      Deal Closed by Partner
                    </span>
                    <p className="text-xs font-bold text-slate-900 mt-0.5">
                      {(request as any).doorstepCheck?.partnerName || request.assignedCollector?.staffName || 'Partner'} · ₹
                      {Number(finalizedAmount).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
                <p className="text-[11px] text-teal-900/90 leading-snug">
                  Verify the doorstep check details &amp; photos, then mark as Collected to send the invoice to the customer&apos;s email.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleUpdateCollectionStatus('COLLECTED')}
                    disabled={mutation.isPending}
                    className="col-span-2 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Mark as Collected &amp; Send Invoice
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowInvoiceModal(true)}
                    className="py-2 px-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1"
                  >
                    <Printer className="w-3.5 h-3.5" /> Preview Invoice
                  </button>
                  <button
                    onClick={() => handleUpdateCollectionStatus('CANCELLED')}
                    disabled={mutation.isPending}
                    className="py-2 px-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-50"
                  >
                    Reject / Issue
                  </button>
                </div>
              </div>
            )}

            {/* Action 1: Assign or Reassign Collection */}
            {(request.status === 'SUBMITTED' ||
              request.status === 'UNDER_REVIEW' ||
              request.status === 'COLLECTION_SCHEDULED' ||
              request.status === 'ASSIGNED_FOR_COLLECTION') && (
                <button
                  onClick={() => setActiveModal('ASSIGN_COLLECTION')}
                  className="w-full py-2.5 px-3 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Truck className="w-4 h-4" />
                  {request.assignedCollector?.staffName ? 'Reassign Collection Staff' : 'Assign Collection Staff'}
                </button>
              )}

            {/* Action 2: Mark as Collected or Reject (Pre-partner submission fallback) */}
            {(request.status === 'SUBMITTED' ||
              request.status === 'UNDER_REVIEW' ||
              request.status === 'COLLECTION_SCHEDULED' ||
              request.status === 'ASSIGNED_FOR_COLLECTION') && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleUpdateCollectionStatus('COLLECTED')}
                    disabled={mutation.isPending}
                    className="py-2.5 px-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Mark as Collected
                  </button>
                  <button
                    onClick={() => handleUpdateCollectionStatus('CANCELLED')}
                    disabled={mutation.isPending}
                    className="py-2.5 px-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-50"
                  >
                    Reject Pickup
                  </button>
                </div>
              )}

            {/* Action 3: Collected -> Doorstep Payout OR Hub Check-in / Inspection */}
            {request.status === 'COLLECTED' && (
              <div className="space-y-2">
                {(request as any).doorstepCheck?.outcome === 'AGREED' && (
                  <button
                    onClick={() => setActiveModal('RECORD_PAYMENT')}
                    className="w-full py-2.5 px-3 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <CreditCard className="w-4 h-4" /> Record Doorstep Payout (₹
                    {Number((request as any).doorstepCheck?.finalAmount || 0).toLocaleString('en-IN')})
                  </button>
                )}
                <button
                  onClick={() => handleUpdateCollectionStatus('RECEIVED_AT_INSPECTION_CENTRE')}
                  disabled={mutation.isPending}
                  className="w-full py-2.5 px-3 bg-indigo-700 hover:bg-indigo-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" /> Check-in at Inspection Hub
                </button>
                <button
                  onClick={() => setActiveModal('INSPECTION')}
                  className="w-full py-2.5 px-3 bg-purple-700 hover:bg-purple-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Search className="w-4 h-4" /> Complete Physical Inspection
                </button>
              </div>
            )}

            {/* Action 4: Physical Inspection */}
            {(request.status === 'RECEIVED_AT_INSPECTION_CENTRE' || request.status === 'UNDER_INSPECTION') && (
              <button
                onClick={() => setActiveModal('INSPECTION')}
                className="w-full py-2.5 px-3 bg-purple-700 hover:bg-purple-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Search className="w-4 h-4" /> Complete Physical Inspection
              </button>
            )}

            {/* Action 5: Final Offer */}
            {request.status === 'UNDER_INSPECTION' && (
              <button
                onClick={() => setActiveModal('FINAL_OFFER')}
                className="w-full py-2.5 px-3 bg-revoo-700 hover:bg-revoo-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <FileText className="w-4 h-4" /> Generate Final Offer
              </button>
            )}

            {/* Action 5b: Customer Offer Decision Override */}
            {request.status === 'AWAITING_CUSTOMER_DECISION' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleUpdateCollectionStatus('OFFER_ACCEPTED')}
                  disabled={mutation.isPending}
                  className="py-2.5 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold disabled:opacity-50"
                >
                  Mark Accepted
                </button>
                <button
                  onClick={() => handleUpdateCollectionStatus('OFFER_REJECTED')}
                  disabled={mutation.isPending}
                  className="py-2.5 px-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold disabled:opacity-50"
                >
                  Mark Rejected
                </button>
              </div>
            )}

            {/* Action 6: Record Payment */}
            {request.status === 'OFFER_ACCEPTED' && (
              <button
                onClick={() => setActiveModal('RECORD_PAYMENT')}
                className="w-full py-2.5 px-3 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <CreditCard className="w-4 h-4" /> Record Customer Payment
              </button>
            )}

            {/* Action 7: Initiate Return */}
            {request.status === 'OFFER_REJECTED' && (
              <button
                onClick={() => setActiveModal('INITIATE_RETURN')}
                className="w-full py-2.5 px-3 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" /> Arrange Device Return
              </button>
            )}

            {request.status === 'RETURN_INITIATED' && (
              <button
                onClick={handleCompleteReturn}
                className="w-full py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" /> Mark Device Returned
              </button>
            )}

            {request.status === 'PAYMENT_COMPLETED' && (
              <div className="p-3 bg-green-50 rounded-lg text-xs text-green-800 font-semibold text-center border border-green-200">
                Transaction Completed Successfully
              </div>
            )}

            {/* Direct Admin Status Editor */}
            {request.status !== 'PAYMENT_COMPLETED' && request.status !== 'RETURNED' && (
              <div className="pt-3 border-t border-slate-100 space-y-1.5">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Change / Edit Status
                </label>
                <div className="flex gap-2">
                  <select
                    value={manualStatus}
                    onChange={(e) => setManualStatus(e.target.value)}
                    className="flex-1 px-2.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="SUBMITTED">Submitted</option>
                    <option value="UNDER_REVIEW">Under Review</option>
                    <option value="COLLECTION_SCHEDULED">Collection Scheduled</option>
                    <option value="ASSIGNED_FOR_COLLECTION">Assigned for Collection</option>
                    <option value="RECEIVED_BY_PARTNER">Received by Partner · Deal Closed</option>
                    <option value="COLLECTED">Verified &amp; Collected (Email Invoice)</option>
                    <option value="RECEIVED_AT_INSPECTION_CENTRE">Received at Inspection Hub</option>
                    <option value="UNDER_INSPECTION">Under Inspection</option>
                    <option value="OFFER_ACCEPTED">Offer Accepted</option>
                    <option value="OFFER_REJECTED">Rejected / Declined</option>
                    <option value="RETURN_INITIATED">Return Initiated</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleUpdateCollectionStatus(manualStatus)}
                    disabled={mutation.isPending || manualStatus === request.status}
                    className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-40"
                  >
                    Save
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Timeline */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm text-xs">
            <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-slate-500" /> Audit Timeline
            </h3>
            <div className="relative pl-4 space-y-4 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
              {request.timeline?.map((item, idx) => (
                <div key={idx} className="relative">
                  <div className="absolute -left-4 top-1 w-2.5 h-2.5 rounded-full bg-slate-400 border-2 border-white"></div>
                  <span className="font-bold text-slate-800 block">{(item.status || 'STATUS_UPDATE').replace(/_/g, ' ')}</span>
                  <p className="text-[11px] text-slate-600 mt-0.5">{item.note}</p>
                  <span className="text-[10px] text-slate-400 block mt-1">
                    {new Date(item.timestamp).toLocaleString('en-IN', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    • By {item.updatedBy || 'System'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* --- MODALS --- */}

      {/* 1. Modal: Assign Collection */}
      {activeModal === 'ASSIGN_COLLECTION' && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Truck className="w-5 h-5 text-amber-600" /> Assign Collection Personnel
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Customer Pickup: <strong className="text-slate-800">{request.pickupAddress?.pincode || 'Tamil Nadu'}</strong> • {request.pickupAddress?.city || request.pickupAddress?.state || 'Local Hub'}
                </p>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {/* Smart Recommendations Section */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Recommended Staff for this Area
                  </label>
                  <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    Live Distance Match
                  </span>
                </div>

                {isStaffLoading ? (
                  <div className="py-4 text-center text-xs text-slate-400">Finding nearby partners...</div>
                ) : staffRecommendations.length === 0 ? (
                  <div className="py-3 text-center text-xs text-slate-400 bg-slate-50 rounded-xl">
                    No exact match found. Please choose an active partner below.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {staffRecommendations.slice(0, 4).map((emp: any) => {
                      const isSelected = collectionStaff === emp.fullName || selectedStaffId === emp._id;
                      const displayRequestNumber = request.requestNumber ? request.requestNumber.replace(/^REV-/i, 'GENIE-') : '';
                      const invoiceNumber = `GENIE-INV-${displayRequestNumber.replace(/^GENIE-/i, '')}`;
                      const latestAgreedCheck = doorstepChecks?.find((c) => c.outcome === 'AGREED');
                      const finalizedAmount =
                        request.paymentId?.amount ??
                        latestAgreedCheck?.finalAmount ??
                        (request as any).doorstepCheck?.finalAmount ??
                        request.activeOfferId?.finalOfferedAmount ??
                        request.indicativeEstimate?.estimatedAmount ??
                        0;
                      const customerEmail = request.customerDetails?.email || (request.userId as any)?.email || '';
                      const canPrintInvoice =
                        request.status === 'RECEIVED_BY_PARTNER' ||
                        request.status === 'COLLECTED' ||
                        request.status === 'RECEIVED_AT_INSPECTION_CENTRE' ||
                        request.status === 'UNDER_INSPECTION' ||
                        request.status === 'OFFER_ACCEPTED' ||
                        request.status === 'PAYMENT_COMPLETED' ||
                        (request as any).doorstepCheck?.outcome === 'AGREED';

                      const handlePrintInvoice = () => {
                        document.body.classList.add('printing-invoice');
                        const cleanup = () => {
                          document.body.classList.remove('printing-invoice');
                          window.removeEventListener('afterprint', cleanup);
                        };
                        window.addEventListener('afterprint', cleanup);
                        window.print();
                        setTimeout(cleanup, 1500);
                      };

                      return (
                        <div
                          key={emp._id}
                          onClick={() => {
                            setSelectedStaffId(emp._id);
                            setCollectionStaff(emp.fullName);
                            setCollectionNotes(
                              `Assigned to ${emp.fullName} (${emp.district} Hub - ${emp.phone}) for doorstep pickup`
                            );
                          }}
                          className={`p-2.5 rounded-xl border text-xs cursor-pointer transition-all flex items-center justify-between ${isSelected
                            ? 'bg-amber-50/80 border-amber-500 shadow-sm ring-1 ring-amber-500'
                            : 'bg-slate-50 border-slate-200 hover:bg-slate-100/70 hover:border-slate-300'
                            }`}
                        >
                          <div className="flex-1 min-w-0 pr-2">
                            <div className="flex items-center gap-1.5 mb-1">
                              <span className="font-bold text-slate-900 truncate">{emp.fullName}</span>
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-700">
                                {emp.employeeCode}
                              </span>
                              <span className="text-[9px] font-extrabold text-emerald-700 bg-emerald-100/80 px-1.5 py-0.5 rounded">
                                {emp.matchBadge}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-slate-500">
                              <span>📍 {emp.district} Hub</span>
                              <span>•</span>
                              <span>📞 {emp.phone}</span>
                              <span>•</span>
                              <span className="flex items-center gap-0.5 text-amber-600 font-bold">
                                <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                                {emp.rating?.toFixed(1) || '5.0'}
                              </span>
                            </div>
                          </div>
                          {isSelected && (
                            <div className="w-6 h-6 rounded-full bg-amber-600 text-white flex items-center justify-center flex-shrink-0">
                              <Check className="w-3.5 h-3.5" />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* All active staff / partner picker */}
              {allEmployees.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">All Active Partners / Staff</label>
                  <select
                    value={selectedStaffId}
                    onChange={(e) => {
                      const emp = allEmployees.find((x: any) => x._id === e.target.value);
                      if (emp) {
                        setSelectedStaffId(emp._id);
                        setCollectionStaff(emp.fullName);
                        setCollectionNotes(
                          `Assigned to ${emp.fullName} (${emp.district} Hub - ${emp.phone}) for doorstep pickup`
                        );
                      } else {
                        setSelectedStaffId('');
                      }
                    }}
                    className="w-full p-2.5 border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  >
                    <option value="">-- Choose staff / partner --</option>
                    {allEmployees.map((emp: any) => (
                      <option key={emp._id} value={emp._id}>
                        {emp.fullName} ({emp.employeeCode}) · {emp.district}
                        {emp.partnerAccessEnabled ? ' · Partner App Enabled' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Staff Selector / Manual Override */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Selected Collection Staff</label>
                <input
                  type="text"
                  value={collectionStaff}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setCollectionStaff(nextName);
                    const exact = allEmployees.find(
                      (emp: any) => emp.fullName?.trim().toLowerCase() === nextName.trim().toLowerCase()
                    );
                    setSelectedStaffId(exact?._id || '');
                  }}
                  placeholder="Enter or select executive name"
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>

              {/* Pickup Date & Slot */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Scheduled Pickup Date</label>
                  <input
                    type="date"
                    value={collectionDate}
                    onChange={(e) => setCollectionDate(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 bg-slate-50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Preferred Time Window</label>
                  <select
                    value={collectionSlot}
                    onChange={(e) => setCollectionSlot(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 bg-slate-50"
                  >
                    <option>Morning (10:00 AM - 01:00 PM)</option>
                    <option>Afternoon (02:00 PM - 05:00 PM)</option>
                    <option>Evening (05:00 PM - 08:00 PM)</option>
                  </select>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Logistics Notes</label>
                <textarea
                  value={collectionNotes}
                  onChange={(e) => setCollectionNotes(e.target.value)}
                  placeholder="Call customer 30 minutes before arrival"
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-xs text-slate-800 bg-slate-50"
                  rows={2}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => setActiveModal(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleAssignCollection}
                disabled={mutation.isPending || !collectionStaff.trim()}
                className="px-5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-sm transition-colors"
              >
                {mutation.isPending ? 'Assigning...' : 'Confirm Assignment'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Modal: Physical Inspection */}
      {activeModal === 'INSPECTION' && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 my-8">
            <h3 className="text-base font-bold text-slate-900">Physical Diagnostic Inspection</h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Actual Screen Condition</label>
                <select
                  value={inspDisplay}
                  onChange={(e) => setInspDisplay(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded text-xs"
                >
                  <option value="FLAWLESS">FLAWLESS</option>
                  <option value="MINOR_SCRATCHES">MINOR_SCRATCHES</option>
                  <option value="DEEP_SCRATCHES">DEEP_SCRATCHES</option>
                  <option value="CRACKED_GLASS">CRACKED_GLASS</option>
                  <option value="BROKEN_OR_DEAD_PIXELS">BROKEN_OR_DEAD_PIXELS</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Actual Body Condition</label>
                <select
                  value={inspBody}
                  onChange={(e) => setInspBody(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded text-xs"
                >
                  <option value="FLAWLESS">FLAWLESS</option>
                  <option value="MINOR_SIGNS_OF_USE">MINOR_SIGNS_OF_USE</option>
                  <option value="DENTED_OR_SCRATCHED">DENTED_OR_SCRATCHED</option>
                  <option value="BENT_OR_CRACKED_BACK">BENT_OR_CRACKED_BACK</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <span className="block text-xs font-semibold text-slate-700">Hardware Functional Checklist</span>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={screenFunctional}
                    onChange={(e) => setScreenFunctional(e.target.checked)}
                  />
                  <span>Display Panels Operational</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={touchFunctional}
                    onChange={(e) => setTouchFunctional(e.target.checked)}
                  />
                  <span>Digitizer / Touch Responsive</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={camerasFunctional}
                    onChange={(e) => setCamerasFunctional(e.target.checked)}
                  />
                  <span>Cameras Functional</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={biometricsFunctional}
                    onChange={(e) => setBiometricsFunctional(e.target.checked)}
                  />
                  <span>Biometrics (Face/Fingerprint)</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Condition Discrepancies (One per line)
              </label>
              <textarea
                value={discrepancyText}
                onChange={(e) => setDiscrepancyText(e.target.value)}
                placeholder="e.g. Scratched bottom chassis not declared by customer&#10;Battery health is 79% (Degraded)"
                className="w-full p-2 border border-slate-300 rounded text-xs"
                rows={2}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Suggested Valuation Offer (₹)
              </label>
              <input
                type="number"
                value={suggestedOffer}
                onChange={(e) => setSuggestedOffer(Number(e.target.value))}
                className="w-full p-2 border border-slate-300 rounded text-xs font-mono font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Customer Visible Explanation
              </label>
              <input
                type="text"
                value={customerVisibleNotes}
                onChange={(e) => setCustomerVisibleNotes(e.target.value)}
                placeholder="Screen verified. Minor hairline scuffs found on frame."
                className="w-full p-2 border border-slate-300 rounded text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setActiveModal(null)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmitInspection}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-purple-700 hover:bg-purple-800 rounded"
              >
                Submit Inspection Report
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Modal: Final Offer */}
      {activeModal === 'FINAL_OFFER' && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Issue Confirmed Final Offer</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Final Confirmed Offer Amount (₹)
              </label>
              <input
                type="number"
                value={finalOfferAmount}
                onChange={(e) => setFinalOfferAmount(Number(e.target.value))}
                className="w-full p-2 border border-slate-300 rounded text-xs font-mono font-bold text-lg text-revoo-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Customer-Facing Offer Rationale
              </label>
              <textarea
                value={offerExplanation}
                onChange={(e) => setOfferExplanation(e.target.value)}
                placeholder="Offer based on physical diagnosis: screen and touch in excellent condition; minor cosmetic wear on bezel."
                className="w-full p-2 border border-slate-300 rounded text-xs"
                rows={3}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setActiveModal(null)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded"
              >
                Cancel
              </button>
              <button
                onClick={handleGenerateFinalOffer}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-revoo-700 hover:bg-revoo-800 rounded"
              >
                Issue Final Offer to Customer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Modal: Record Payment */}
      {activeModal === 'RECORD_PAYMENT' && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Record Buyback Payment</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Payout Amount (₹)</label>
              <input
                type="number"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(Number(e.target.value))}
                className="w-full p-2 border border-slate-300 rounded text-xs font-mono font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Disbursement Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded text-xs"
              >
                <option value="UPI">UPI Instant Transfer</option>
                <option value="BANK_TRANSFER">Direct Bank NEFT/IMPS</option>
                <option value="CASH">Cash on Inspection</option>
                <option value="CHEQUE">Corporate Cheque</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Transaction Reference ID / UTR
              </label>
              <input
                type="text"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="e.g. UPI/2026/8947289172 or NEFT-8912"
                className="w-full p-2 border border-slate-300 rounded text-xs font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setActiveModal(null)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded"
              >
                Cancel
              </button>
              <button
                onClick={handleRecordPayment}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded"
              >
                Confirm Payment & Complete Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Modal: Initiate Return */}
      {activeModal === 'INITIATE_RETURN' && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Initiate Rejected Device Return</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Return Courier / Staff Name</label>
              <input
                type="text"
                value={returnStaff}
                onChange={(e) => setReturnStaff(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Return Waybill / Tracking ID</label>
              <input
                type="text"
                value={returnTracking}
                onChange={(e) => setReturnTracking(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Logistics Notes</label>
              <textarea
                value={returnNotes}
                onChange={(e) => setReturnNotes(e.target.value)}
                placeholder="Device safely boxed with original accessories for return handover."
                className="w-full p-2 border border-slate-300 rounded text-xs"
                rows={2}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setActiveModal(null)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded"
              >
                Cancel
              </button>
              <button
                onClick={handleInitiateReturn}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded"
              >
                Confirm Return Initiation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Buyback Purchase / Collection Invoice Modal */}
      {showInvoiceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full my-auto shadow-2xl border border-slate-200 flex flex-col max-h-[92vh] overflow-hidden">
            <div className="flex items-center justify-between px-6 py-3.5 border-b border-slate-100 bg-slate-50 shrink-0">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-2">
                <FileText className="w-4 h-4 text-purple-700" /> Device Purchase &amp; Collection Invoice
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrintInvoice}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white rounded-lg text-xs font-semibold shadow-sm transition"
                >
                  <Printer className="w-3.5 h-3.5" /> Print Invoice
                </button>
                <button
                  type="button"
                  onClick={() => setShowInvoiceModal(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div id="genie-printable-invoice" className="p-8 overflow-y-auto space-y-6 text-slate-900 bg-white">
              <div className="flex justify-between items-start border-b border-slate-200 pb-5">
                <div className="flex items-center gap-3">
                  <img
                    src="/genie_emblem.png"
                    alt="GENIE Logo"
                    className="w-12 h-12 object-contain rounded-lg border border-slate-200 p-1 bg-white"
                  />
                  <div>
                    <h2 className="text-2xl font-black tracking-tight text-slate-900">GENIE</h2>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                      Genie Technologies Pvt. Ltd.
                    </p>
                    <p className="text-[10px] text-slate-500 leading-tight mt-0.5">
                      Official Buyback Collection &amp; Payout Invoice
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="inline-block px-3 py-1 bg-emerald-50 text-emerald-800 text-xs font-black uppercase rounded border border-emerald-200 tracking-wider">
                    PURCHASE INVOICE
                  </span>
                  <div className="text-xs font-bold text-slate-900 mt-2 font-mono">Invoice: {invoiceNumber}</div>
                  <div className="text-[11px] text-slate-500 font-mono">Request: {displayRequestNumber}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Date:{' '}
                    {new Date((request as any).doorstepCheck?.checkedAt || request.updatedAt || request.createdAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6 bg-slate-50/70 p-4 rounded-xl border border-slate-200 text-xs">
                <div>
                  <span className="font-bold text-slate-500 uppercase tracking-wider text-[10px] block mb-1">
                    Collected &amp; Purchased By:
                  </span>
                  <div className="font-bold text-slate-900">Genie Buyback Desk</div>
                  <div className="text-slate-600 text-[11px] mt-0.5 leading-relaxed">
                    Partner:{' '}
                    <span className="font-semibold text-slate-900">
                      {latestAgreedCheck?.partnerName || (request as any).doorstepCheck?.partnerName || request.assignedCollector?.staffName || 'Genie Pickup Team'}
                    </span>
                    {latestAgreedCheck?.partnerCode ? ` (${latestAgreedCheck.partnerCode})` : ''}
                    <br />
                    Helpline: +91 93638 59553 (9 AM - 9 PM)
                    <br />
                    Support: genietnsupportteam@gmail.com
                  </div>
                </div>

                <div>
                  <span className="font-bold text-slate-500 uppercase tracking-wider text-[10px] block mb-1">
                    Seller (Customer) Details:
                  </span>
                  <div className="font-bold text-slate-900">
                    {request.customerDetails?.fullName || (request.userId as any)?.fullName || 'Customer'}
                  </div>
                  <div className="text-slate-600 text-[11px] mt-0.5 leading-relaxed">
                    {request.pickupAddress?.street ? `${request.pickupAddress.street}, ` : ''}
                    {request.pickupAddress?.area ? `${request.pickupAddress.area}, ` : ''}
                    {request.pickupAddress?.city || ''}, {request.pickupAddress?.state || ''} - {request.pickupAddress?.pincode || ''}
                  </div>
                  <div className="text-slate-600 text-[11px] mt-1">
                    Phone: <span className="font-medium text-slate-900">{request.customerDetails?.phone || 'N/A'}</span>
                  </div>
                  {customerEmail && (
                    <div className="text-slate-600 text-[11px]">
                      Email: <span className="font-medium text-slate-900">{customerEmail}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-100 text-slate-700 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200">
                    <tr>
                      <th className="p-3">Device Details</th>
                      <th className="p-3">IMEI / Serial</th>
                      <th className="p-3 text-right">Initial Quote</th>
                      <th className="p-3 text-right">Final Payout</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="p-3">
                        <div className="font-bold text-slate-900">
                          {request.deviceDetails?.brandName} {request.deviceDetails?.modelName}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Storage: {latestAgreedCheck?.device?.checkedStorage || request.deviceDetails?.storageCapacity || 'Standard'}
                        </div>
                      </td>
                      <td className="p-3 font-mono text-slate-700">
                        {latestAgreedCheck?.imei || request.deviceDetails?.imeiOrSerial || '—'}
                      </td>
                      <td className="p-3 text-right font-mono text-slate-600">
                        ₹{Number(latestAgreedCheck?.quotedAmount ?? request.indicativeEstimate?.estimatedAmount ?? 0).toLocaleString('en-IN')}
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-emerald-700 text-sm">
                        ₹{Number(finalizedAmount).toLocaleString('en-IN')}
                      </td>
                    </tr>
                    {latestAgreedCheck?.changes &&
                      latestAgreedCheck.changes.map((c, idx) => (
                        <tr key={idx} className="bg-slate-50/50 text-[11px] text-slate-600">
                          <td className="px-3 py-2" colSpan={3}>
                            Doorstep adjustment: {c.component}
                          </td>
                          <td className={`px-3 py-2 text-right font-mono font-semibold ${c.difference < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                            {c.difference < 0 ? `-₹${Math.abs(c.difference).toLocaleString('en-IN')}` : `+₹${c.difference.toLocaleString('en-IN')}`}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-200 text-xs">
                <div className="text-slate-600">
                  <div>
                    Payout Method:{' '}
                    <span className="font-bold text-slate-900">
                      {request.payoutDetails?.method === 'INSTANT_CASH'
                        ? 'Instant Cash'
                        : request.payoutDetails?.method === 'UPI'
                          ? `UPI (${request.payoutDetails?.upiId || 'Provided'})`
                          : request.payoutDetails?.bankName || request.payoutDetails?.method || 'Doorstep Payout'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Status:{' '}
                    <span className="font-semibold text-emerald-700">
                      {request.status === 'PAYMENT_COMPLETED'
                        ? 'Collected & Payment Completed'
                        : request.status === 'COLLECTED'
                          ? 'Verified & Marked Collected'
                          : 'Received by Partner (Deal Closed)'}
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Total Settled</div>
                  <div className="text-xl font-black text-emerald-700 font-mono">
                    ₹{Number(finalizedAmount).toLocaleString('en-IN')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
