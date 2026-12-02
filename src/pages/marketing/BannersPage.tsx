import React, { useEffect, useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Edit2, CheckCircle2, XCircle, Smartphone, Flame, ShoppingBag, Upload, X, Loader2, ImagePlus, AlertCircle, Crop, Clock, Images } from 'lucide-react';
import { apiClient } from '../../api/client';
import { resolveImageUrl } from '../../utils/assetUrl';
import { uploadImageFile } from '../../utils/uploadImage';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { BannerPhotoAdjuster, ImageAdjust } from '../../components/banners/BannerPhotoAdjuster';

interface Banner {
  _id: string;
  /** Text is optional: a banner can be just a photo (a poster with its own text) */
  tag?: string;
  title?: string;
  subtitle?: string;
  badge?: string;
  color1: string;
  color2: string;
  icon: string;
  /** The photo customers see (framed with "Adjust") */
  imageUrl?: string;
  /** The photo as uploaded, kept so the framing can be changed again */
  sourceImageUrl?: string;
  imageAdjust?: ImageAdjust | null;
  isPopupModal?: boolean;
  popupActionText?: string;
  popupActionUrl?: string;
  linkUrl: string;
  isActive: boolean;
  displayOrder: number;
}

const EMPTY_BANNER_MESSAGE = 'Add a banner photo, or a title for a text banner.';

/** Banner photos are displayed full and uncropped on the website & app */
const PHOTO_HINT = 'JPEG, PNG or WebP · full uploaded image shown without cropping';

const gradient = (c1?: string, c2?: string) => `linear-gradient(135deg, ${c1 || '#059669'}, ${c2 || '#022C22'})`;

/** What the app and the website show for a banner: the photo in full, or the colours and text. */
const BannerVisual: React.FC<{ banner: Partial<Banner>; size?: 'sm' | 'md' }> = ({ banner: b, size = 'md' }) => {
  if (b.imageUrl) {
    return (
      <div className="w-full bg-slate-950/5 flex items-center justify-center overflow-hidden">
        <img
          src={resolveImageUrl(b.imageUrl)}
          alt={b.title || 'Banner photo'}
          className={`w-full h-auto object-contain ${size === 'sm' ? 'max-h-40' : 'max-h-56'}`}
        />
      </div>
    );
  }
  const small = size === 'sm';
  return (
    <div className={`w-full aspect-[7/3] flex flex-col justify-center text-white ${small ? 'p-3' : 'p-5'}`} style={{ background: gradient(b.color1, b.color2) }}>
      {(b.tag || b.badge) && (
        <div className={`flex items-center justify-between gap-2 ${small ? 'text-[9px] mb-1.5' : 'text-[10px] mb-2'}`}>
          {b.tag ? <span className="px-1.5 py-0.5 rounded font-black bg-emerald-400 text-slate-950">{b.tag}</span> : <span />}
          {b.badge && <span className="px-1.5 py-0.5 rounded-full bg-white/20 font-semibold">{b.badge}</span>}
        </div>
      )}
      {b.title ? (
        <h4 className={`font-black leading-tight line-clamp-2 ${small ? 'text-xs' : 'text-lg'}`}>{b.title}</h4>
      ) : (
        <h4 className={`italic text-white/60 ${small ? 'text-[10px]' : 'text-sm'}`}>Add a photo, or a title</h4>
      )}
      {b.subtitle && <p className={`text-slate-200 mt-1 line-clamp-2 ${small ? 'text-[10px]' : 'text-xs'}`}>{b.subtitle}</p>}
    </div>
  );
};

export const BannersPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState<Banner | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  // Banner waiting for "Delete" in the in-page confirm window
  const [pendingDelete, setPendingDelete] = useState<Banner | null>(null);
  // "Adjust" window, and the photo just uploaded in this session (opened from the computer, full size)
  const [adjusting, setAdjusting] = useState(false);
  const [localPhoto, setLocalPhoto] = useState<{ blobUrl: string; storedUrl: string } | null>(null);
  const bulkInputRef = useRef<HTMLInputElement | null>(null);
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(null);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [swipeSecondsInput, setSwipeSecondsInput] = useState<string>('5');
  const [swipeFeedback, setSwipeFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const blankForm = (order = 1) => ({
    tag: '',
    title: '',
    subtitle: '',
    badge: '',
    color1: '#059669',
    color2: '#022C22',
    icon: 'flash_on',
    imageUrl: '',
    sourceImageUrl: '',
    imageAdjust: null as ImageAdjust | null,
    isPopupModal: false,
    popupActionText: 'BUY NOW — LIVE SALE',
    popupActionUrl: '/buy',
    linkUrl: '/catalogue/brands',
    isActive: true,
    displayOrder: order,
  });
  const [formValues, setFormValues] = useState(blankForm());

  const { data: bannerPayload, isLoading } = useQuery<{ banners: Banner[]; autoSwipeSeconds: number }>({
    queryKey: ['admin-banners'],
    queryFn: async () => {
      const res = await apiClient.get('/catalogue/admin/banners');
      return {
        banners: res.data?.data || [],
        autoSwipeSeconds: typeof res.data?.settings?.autoSwipeSeconds === 'number' ? res.data.settings.autoSwipeSeconds : 5,
      };
    },
  });

  const banners = bannerPayload?.banners;
  const savedSwipeSeconds = bannerPayload?.autoSwipeSeconds ?? 5;

  useEffect(() => {
    setSwipeSecondsInput(String(savedSwipeSeconds));
  }, [savedSwipeSeconds]);

  const settingsMutation = useMutation({
    mutationFn: async (autoSwipeSeconds: number) =>
      (await apiClient.put('/catalogue/admin/banners/settings', { autoSwipeSeconds })).data,
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['admin-banners'] });
      setSwipeFeedback({ kind: 'ok', text: res?.message || 'Saved.' });
    },
    onError: (err: any) => {
      setSwipeFeedback({
        kind: 'err',
        text: err?.response?.data?.message || 'Could not update auto-swipe interval.',
      });
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: any) => {
      if (editingBanner) {
        return (await apiClient.put(`/catalogue/admin/banners/${editingBanner._id}`, payload)).data;
      }
      return (await apiClient.post('/catalogue/admin/banners', payload)).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-banners'] });
      setIsModalOpen(false);
      setEditingBanner(null);
    },
    onError: (err: any) => {
      setFormError(err?.response?.data?.message || 'The banner could not be saved. Please try again.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return (await apiClient.delete(`/catalogue/admin/banners/${id}`)).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-banners'] });
      setPendingDelete(null);
    },
  });

  // A photo dropped just outside the drop area must not open in the tab (and lose the form)
  useEffect(() => {
    if (!isModalOpen) return;
    const stop = (e: DragEvent) => e.preventDefault();
    window.addEventListener('dragover', stop);
    window.addEventListener('drop', stop);
    return () => {
      window.removeEventListener('dragover', stop);
      window.removeEventListener('drop', stop);
    };
  }, [isModalOpen]);

  const openModal = () => {
    setFormError(null);
    setDragOver(false);
    setIsModalOpen(true);
  };

  const handleOpenAdd = () => {
    setEditingBanner(null);
    setFormValues(blankForm((banners?.length || 0) + 1));
    openModal();
  };

  const handleOpenEdit = (banner: Banner) => {
    setEditingBanner(banner);
    setFormValues({
      tag: banner.tag || '',
      title: banner.title || '',
      subtitle: banner.subtitle || '',
      badge: banner.badge || '',
      color1: banner.color1 || '#059669',
      color2: banner.color2 || '#022C22',
      icon: banner.icon || 'flash_on',
      imageUrl: banner.imageUrl || '',
      sourceImageUrl: banner.sourceImageUrl || '',
      imageAdjust: banner.imageAdjust || null,
      isPopupModal: banner.isPopupModal || false,
      popupActionText: banner.popupActionText || 'BUY NOW — LIVE SALE',
      popupActionUrl: banner.popupActionUrl || '/buy',
      linkUrl: banner.linkUrl || '/catalogue/brands',
      isActive: banner.isActive,
      displayOrder: banner.displayOrder,
    });
    openModal();
  };

  // Banner photos go straight to the image store (Cloudflare R2); the banner only keeps the URL
  const uploadBannerFile = async (file?: File | null) => {
    if (!file) return;
    setFormError(null);
    if (!file.type.startsWith('image/')) {
      setFormError('Please choose an image file (JPEG, PNG or WebP).');
      return;
    }
    setUploading(true);
    try {
      // Keep the full uploaded photo as-is without forcing any 7:3 crop or blur padding.
      const url = await uploadImageFile(file, 'banners', { name: formValues.title || 'banner', maxDim: 2000 });
      setFormValues((prev) => ({ ...prev, imageUrl: url, sourceImageUrl: url, imageAdjust: null }));
      const blobUrl = URL.createObjectURL(file);
      setLocalPhoto((prev) => {
        if (prev) URL.revokeObjectURL(prev.blobUrl);
        return { blobUrl, storedUrl: url };
      });
    } catch (err: any) {
      setFormError(err?.message || 'Banner photo upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  // The original photo for "Adjust": the file from this session if it's the same photo, else the stored one
  const adjustSource = (() => {
    const original = formValues.sourceImageUrl || formValues.imageUrl;
    if (!original) return null;
    return localPhoto && localPhoto.storedUrl === original ? localPhoto.blobUrl : original;
  })();

  const applyAdjust = async ({ blob, adjust }: { blob: Blob; adjust: ImageAdjust }) => {
    const file = new File([blob], `banner.${blob.type === 'image/jpeg' ? 'jpg' : 'webp'}`, { type: blob.type });
    const url = await uploadImageFile(file, 'banners', { name: formValues.title || 'banner', maxDim: 2000 });
    setFormValues((prev) => ({ ...prev, sourceImageUrl: prev.sourceImageUrl || prev.imageUrl, imageUrl: url, imageAdjust: adjust }));
    setAdjusting(false);
  };

  const handlePickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    uploadBannerFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (!uploading) uploadBannerFile(e.dataTransfer.files?.[0]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!formValues.imageUrl.trim() && !formValues.title.trim()) {
      setFormError(EMPTY_BANNER_MESSAGE);
      return;
    }
    saveMutation.mutate(formValues);
  };

  const handleBulkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const images = files.filter((f) => f.type.startsWith('image/'));
    if (images.length === 0) {
      setBulkError('Please choose image files (JPEG, PNG or WebP).');
      return;
    }

    setBulkError(null);
    setBulkProgress({ done: 0, total: images.length });
    const baseOrder = (banners?.reduce((m, b) => Math.max(m, b.displayOrder || 0), 0) || 0) + 1;

    try {
      for (let i = 0; i < images.length; i++) {
        const file = images[i];
        const url = await uploadImageFile(file, 'banners', { name: `banner-${baseOrder + i}`, maxDim: 2000 });
        await apiClient.post('/catalogue/admin/banners', {
          imageUrl: url,
          sourceImageUrl: url,
          linkUrl: '/catalogue/brands',
          isActive: true,
          displayOrder: baseOrder + i,
        });
        setBulkProgress({ done: i + 1, total: images.length });
      }
      queryClient.invalidateQueries({ queryKey: ['admin-banners'] });
    } catch (err: any) {
      setBulkError(err?.response?.data?.message || err?.message || 'Some banner photos could not be uploaded.');
    } finally {
      setBulkProgress(null);
    }
  };

  const handleSaveSwipeSeconds = (val?: number) => {
    setSwipeFeedback(null);
    const num = val ?? Number(swipeSecondsInput);
    if (!Number.isFinite(num) || num < 0 || num > 60 || (num > 0 && num < 1)) {
      setSwipeFeedback({ kind: 'err', text: 'Enter 1–60 seconds (or 0 for manual only).' });
      return;
    }
    const clean = Math.round(num * 10) / 10;
    setSwipeSecondsInput(String(clean));
    settingsMutation.mutate(clean);
  };

  const activeCarouselCount = banners?.filter((b) => b.isActive && !b.isPopupModal).length || 0;
  const hasPhoto = Boolean(formValues.imageUrl.trim());

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Promotional Banners & Popups</h1>
          <p className="text-sm text-slate-500 mt-1">
            Banners show at the top of the home screen in the mobile app and on the website (genietn.in), above the main
            section. Upload a photo, or write a text banner.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={bulkInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleBulkUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={Boolean(bulkProgress)}
            onClick={() => bulkInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg text-sm font-semibold hover:bg-slate-50 disabled:opacity-60 transition-colors shadow-sm"
          >
            {bulkProgress ? <Loader2 className="w-4 h-4 animate-spin text-emerald-600" /> : <Images className="w-4 h-4 text-emerald-600" />}
            <span>{bulkProgress ? `Uploading ${bulkProgress.done}/${bulkProgress.total}…` : 'Add Multiple Photos'}</span>
          </button>
          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>New Banner / Modal</span>
          </button>
        </div>
      </div>

      {/* Auto-swipe carousel timing control */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Banner Auto-Swipe Speed</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeCarouselCount >= 2
                ? `${activeCarouselCount} active banners live — website and mobile app swipe right every ${savedSwipeSeconds === 0 ? 'manual click (auto-swipe paused)' : `${savedSwipeSeconds}s`}.`
                : 'When 2 or more active banners are live, the website & mobile app automatically swipe right at this speed.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[3, 5, 8, 10, 0].map((sec) => {
            const active = Number(swipeSecondsInput) === sec;
            return (
              <button
                key={sec}
                type="button"
                disabled={settingsMutation.isPending}
                onClick={() => handleSaveSwipeSeconds(sec)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {sec === 0 ? 'Off (Manual)' : `${sec}s`}
              </button>
            );
          })}

          <div className="flex items-center gap-1.5 ml-1">
            <input
              type="number"
              min={0}
              max={60}
              step={1}
              value={swipeSecondsInput}
              onChange={(e) => {
                setSwipeFeedback(null);
                setSwipeSecondsInput(e.target.value);
              }}
              aria-label="Auto-swipe interval in seconds"
              className="w-16 text-xs font-semibold p-2 border border-slate-300 rounded-lg text-center"
            />
            <span className="text-xs text-slate-500 font-medium">sec</span>
            <button
              type="button"
              disabled={settingsMutation.isPending}
              onClick={() => handleSaveSwipeSeconds()}
              className="px-3 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors"
            >
              {settingsMutation.isPending ? 'Saving…' : 'Save'}
            </button>
          </div>

          {swipeFeedback && (
            <span className={`text-xs font-medium ${swipeFeedback.kind === 'ok' ? 'text-emerald-700' : 'text-red-600'}`}>
              {swipeFeedback.text}
            </span>
          )}
        </div>
      </div>

      {bulkError && (
        <p className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0 mt-px" /> {bulkError}
        </p>
      )}

      {/* Grid of Banners */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 bg-slate-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {banners?.map((b) => (
            <div
              key={b._id}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
            >
              {/* Banner as customers see it */}
              <div className="relative">
                <BannerVisual banner={b} />
                {b.isPopupModal && (
                  <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full font-bold text-[10px] bg-red-500 text-white flex items-center gap-1 shadow-sm">
                    <Flame className="w-3 h-3" /> Live Sale Modal
                  </span>
                )}
              </div>

              <div className="px-3 pt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                <span className="truncate">
                  {b.title || (b.imageUrl ? 'Photo banner' : 'Untitled')} · opens {b.linkUrl || '/catalogue/brands'}
                </span>
                <span className="shrink-0">Order {b.displayOrder}</span>
              </div>

              {/* Card Footer Controls */}
              <div className="p-3 mt-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  {b.isActive ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Live on app & website
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-400 font-medium">
                      <XCircle className="w-3.5 h-3.5" /> Inactive
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpenEdit(b)}
                    className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200 rounded-md transition-colors"
                    title="Edit Banner"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      deleteMutation.reset();
                      setPendingDelete(b);
                    }}
                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                    title="Delete Banner"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        danger
        title="Delete this banner?"
        message={
          <>
            <span className="font-semibold text-slate-800">
              {pendingDelete?.title || (pendingDelete?.imageUrl ? 'This photo banner' : 'This banner')}
            </span>{' '}
            will be removed from the app and the website. This can't be undone. To hide it for now, edit it and switch it off instead.
          </>
        }
        confirmLabel="Delete banner"
        busy={deleteMutation.isPending}
        error={deleteMutation.isError ? 'The banner could not be deleted. Please try again.' : null}
        onConfirm={() => pendingDelete && deleteMutation.mutate(pendingDelete._id)}
        onCancel={() => setPendingDelete(null)}
      />

      <BannerPhotoAdjuster
        open={adjusting && Boolean(adjustSource)}
        source={adjustSource}
        initial={formValues.imageAdjust}
        colors={[formValues.color1, formValues.color2]}
        onCancel={() => setAdjusting(false)}
        onApply={applyAdjust}
      />

      {/* Edit / Add Modal with Live Preview */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex justify-center items-start sm:items-center bg-black/60 p-3 sm:p-6 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl border border-slate-200 my-auto max-h-[92vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0 bg-white sticky top-0 z-10">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  {editingBanner ? 'Edit Promotional Banner / Popup' : 'Create New Promotional Banner'}
                </h2>
                <p className="text-xs text-slate-500">Drop in a photo, or write a text banner. The preview shows what customers see.</p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Form Controls (7 cols) */}
                <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-3.5">
                  {/* Banner photo: drag & drop or click */}
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-slate-700">Banner Photo / Poster</label>
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (!dragOver) setDragOver(true);
                      }}
                      onDragLeave={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(false);
                      }}
                      onDrop={handleDrop}
                      className={`relative rounded-xl border-2 border-dashed transition-colors ${
                        dragOver ? 'border-emerald-500 bg-emerald-50' : 'border-slate-300 bg-slate-50 hover:border-emerald-400'
                      }`}
                    >
                      {hasPhoto ? (
                        <div className="p-2 space-y-2">
                          <div className="rounded-lg overflow-hidden border border-slate-200 bg-white flex items-center justify-center">
                            <img src={resolveImageUrl(formValues.imageUrl)} alt="Banner photo" className="w-full h-auto max-h-56 object-contain" />
                          </div>
                          <div className="flex items-center justify-between gap-2 px-1">
                            <span className="text-[11px] text-slate-500">
                              {formValues.imageAdjust ? 'Framed with Adjust. ' : ''}Drop another photo here to replace it
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setAdjusting(true)}
                                disabled={uploading}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition disabled:opacity-50"
                              >
                                <Crop className="w-3.5 h-3.5" /> Adjust
                              </button>
                              <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold border border-slate-300 transition">
                                <Upload className="w-3.5 h-3.5" /> Replace
                                <input type="file" accept="image/*" className="hidden" onChange={handlePickFile} disabled={uploading} />
                              </label>
                              <button
                                type="button"
                                onClick={() => setFormValues({ ...formValues, imageUrl: '', sourceImageUrl: '', imageAdjust: null })}
                                className="px-2.5 py-1.5 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 font-semibold rounded-lg"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center gap-1.5 px-4 py-7 text-center cursor-pointer">
                          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-emerald-600">
                            <ImagePlus className="w-5 h-5" />
                          </span>
                          <span className="text-xs font-semibold text-slate-800">
                            {dragOver ? 'Drop the photo to upload it' : 'Drag a photo here, or click to upload'}
                          </span>
                          <span className="text-[11px] text-slate-500">{PHOTO_HINT}</span>
                          <input type="file" accept="image/*" className="hidden" onChange={handlePickFile} disabled={uploading} />
                        </label>
                      )}
                      {uploading && (
                        <div className="absolute inset-0 flex items-center justify-center gap-2 rounded-xl bg-white/85 text-xs font-semibold text-slate-700">
                          <Loader2 className="w-4 h-4 animate-spin text-emerald-600" /> Uploading photo…
                        </div>
                      )}
                    </div>
                    <input
                      type="url"
                      value={formValues.imageUrl}
                      onChange={(e) => setFormValues({ ...formValues, imageUrl: e.target.value, sourceImageUrl: '', imageAdjust: null })}
                      className="w-full text-xs p-2.5 border border-slate-300 rounded-lg"
                      placeholder="or paste an image link (https://…)"
                    />
                  </div>

                  {/* Text: optional */}
                  <div className="pt-1">
                    <p className="text-xs font-semibold text-slate-700">
                      Text <span className="font-normal text-slate-400">(optional)</span>
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {hasPhoto && !formValues.isPopupModal
                        ? 'With a photo, the app and website show just the photo, so you can leave these empty.'
                        : 'No photo? Write at least a title; it is shown on your colours below.'}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Pill Tag</label>
                      <input
                        type="text"
                        value={formValues.tag}
                        onChange={(e) => setFormValues({ ...formValues, tag: e.target.value })}
                        className="w-full text-xs p-2.5 border border-slate-300 rounded-lg"
                        placeholder="e.g. HOT DEAL"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Badge Text</label>
                      <input
                        type="text"
                        value={formValues.badge}
                        onChange={(e) => setFormValues({ ...formValues, badge: e.target.value })}
                        className="w-full text-xs p-2.5 border border-slate-300 rounded-lg"
                        placeholder="e.g. Limited Time"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Banner Title</label>
                    <input
                      type="text"
                      value={formValues.title}
                      onChange={(e) => setFormValues({ ...formValues, title: e.target.value })}
                      className="w-full text-xs p-2.5 border border-slate-300 rounded-lg font-medium"
                      placeholder="e.g. Sell Old Phone at Highest Price"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Subtitle / Promo Details</label>
                    <textarea
                      value={formValues.subtitle}
                      onChange={(e) => setFormValues({ ...formValues, subtitle: e.target.value })}
                      className="w-full text-xs p-2.5 border border-slate-300 rounded-lg"
                      rows={2}
                      placeholder="e.g. Instant ₹1,500 extra valuation on exchange"
                    />
                  </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Gradient Start Color</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={formValues.color1}
                        onChange={(e) => setFormValues({ ...formValues, color1: e.target.value })}
                        className="w-8 h-8 rounded border border-slate-300 cursor-pointer p-0"
                      />
                      <input
                        type="text"
                        value={formValues.color1}
                        onChange={(e) => setFormValues({ ...formValues, color1: e.target.value })}
                        className="w-full text-xs p-2 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Gradient End Color</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={formValues.color2}
                        onChange={(e) => setFormValues({ ...formValues, color2: e.target.value })}
                        className="w-8 h-8 rounded border border-slate-300 cursor-pointer p-0"
                      />
                      <input
                        type="text"
                        value={formValues.color2}
                        onChange={(e) => setFormValues({ ...formValues, color2: e.target.value })}
                        className="w-full text-xs p-2 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* 3D Live Sale Popup Modal Toggle */}
                <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="isPopupModal"
                      checked={formValues.isPopupModal}
                      onChange={(e) => setFormValues({ ...formValues, isPopupModal: e.target.checked })}
                      className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                    />
                    <label htmlFor="isPopupModal" className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 text-red-500" />
                      Trigger as Interactive 3D App Launch Modal (Live Sale / Buy Now)
                    </label>
                  </div>
                  {formValues.isPopupModal && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div>
                        <label className="block text-[10px] font-semibold text-emerald-900 mb-0.5">CTA Button Label</label>
                        <input
                          type="text"
                          value={formValues.popupActionText}
                          onChange={(e) => setFormValues({ ...formValues, popupActionText: e.target.value })}
                          className="w-full text-xs p-1.5 border border-emerald-300 rounded bg-white"
                          placeholder="BUY NOW — LIVE SALE"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-emerald-900 mb-0.5">Destination Route</label>
                        <input
                          type="text"
                          value={formValues.popupActionUrl}
                          onChange={(e) => setFormValues({ ...formValues, popupActionUrl: e.target.value })}
                          className="w-full text-xs p-1.5 border border-emerald-300 rounded bg-white"
                          placeholder="/buy"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Click Route (Banner)</label>
                    <input
                      type="text"
                      value={formValues.linkUrl}
                      onChange={(e) => setFormValues({ ...formValues, linkUrl: e.target.value })}
                      className="w-full text-xs p-2.5 border border-slate-300 rounded-lg"
                      placeholder="/catalogue/brands or /buy"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">/catalogue/brands opens Sell, /buy opens Buy (app and website)</p>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Display Priority Order</label>
                    <input
                      type="number"
                      value={formValues.displayOrder}
                      onChange={(e) => setFormValues({ ...formValues, displayOrder: Number(e.target.value) })}
                      className="w-full text-xs p-2.5 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="isActive"
                    checked={formValues.isActive}
                    onChange={(e) => setFormValues({ ...formValues, isActive: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <label htmlFor="isActive" className="text-xs font-medium text-slate-700">
                    Show in the app and on the website now
                  </label>
                </div>

                {formError && (
                  <p className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-px" /> {formError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saveMutation.isPending || uploading}
                    className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg hover:bg-emerald-700 disabled:opacity-60 transition-colors shadow-sm"
                  >
                    {saveMutation.isPending ? 'Saving...' : uploading ? 'Uploading photo…' : 'Save Banner'}
                  </button>
                </div>
              </form>

              {/* Right Column: Live Preview (5 cols) */}
              <div className="lg:col-span-5 bg-slate-900 p-4 rounded-2xl flex flex-col items-center justify-center border border-slate-800">
                <div className="flex items-center gap-1.5 text-xs text-slate-400 font-semibold mb-3 self-start">
                  <Smartphone className="w-4 h-4 text-emerald-400" />
                  <span>Live preview (app and website)</span>
                </div>

                {/* Mobile Device Frame */}
                <div className="w-full max-w-[280px] bg-black rounded-3xl p-3 border-4 border-slate-700 shadow-2xl relative">
                  {/* Speaker & camera notch */}
                  <div className="w-20 h-3.5 bg-slate-800 rounded-full mx-auto mb-3" />

                  {formValues.isPopupModal ? (
                    /* Modal Preview */
                    <div className="bg-[#121212] border border-emerald-500/40 rounded-2xl p-4 text-center shadow-xl space-y-2.5 animate-in zoom-in-95">
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 text-[9px] font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping" />
                        LIVE SALE
                      </div>

                      {formValues.imageUrl ? (
                        <img
                          src={resolveImageUrl(formValues.imageUrl)}
                          alt="preview"
                          className="w-full h-24 object-cover rounded-xl border border-slate-800"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-emerald-600 to-emerald-400 mx-auto flex items-center justify-center shadow-lg shadow-emerald-500/30">
                          <Flame className="w-6 h-6 text-white" />
                        </div>
                      )}

                      {formValues.title && <h4 className="text-sm font-black text-white leading-tight">{formValues.title}</h4>}
                      {formValues.subtitle && <p className="text-[10px] text-slate-300 leading-normal">{formValues.subtitle}</p>}

                      <button
                        type="button"
                        className="w-full py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-500/30"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        {formValues.popupActionText || 'BUY NOW — LIVE SALE'}
                      </button>
                    </div>
                  ) : (
                    /* Home-screen banner, exactly as it is shown */
                    <div className="rounded-2xl overflow-hidden shadow-lg">
                      <BannerVisual banner={formValues} size="sm" />
                    </div>
                  )}

                  {/* Bottom bar */}
                  <div className="w-24 h-1 bg-slate-700 rounded-full mx-auto mt-4" />
                </div>
                {!formValues.isPopupModal && (
                  <p className="text-[11px] text-slate-400 mt-3 text-center max-w-[280px]">
                    {hasPhoto
                      ? 'Photo banners are shown as they are. Put any text you need on the photo itself.'
                      : 'Text banner: your colours with the tag, title and subtitle.'}
                  </p>
                )}
              </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
