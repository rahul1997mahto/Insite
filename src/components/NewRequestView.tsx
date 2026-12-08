import React, { useState } from 'react';
import { Camera, CheckCircle2, MapPin, Plus, Ruler, Trash2 } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { RoomMeasurement, ServiceType } from '../types/portal';
import {
  ALL_SERVICE_TYPES,
  calculateRoomAreaSqFt,
  calculateTotalAreaSqFt,
} from '../utils/construction';
import { t } from '../utils/i18n';

interface NewRequestViewProps {
  onSubmitted?: () => void;
}

export const NewRequestView: React.FC<NewRequestViewProps> = ({ onSubmitted }) => {
  const { user, language, todayISO, submitLeadRequest } = usePortal();

  const [requestType, setRequestType] = useState<'site_request' | 'measurement_request'>(
    'site_request'
  );
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState('');
  const [mapsPinUrl, setMapsPinUrl] = useState('https://maps.google.com/?q=19.2575,72.8648');
  const [services, setServices] = useState<ServiceType[]>(['Waterproofing']);
  const [description, setDescription] = useState('');
  const [preferredDate, setPreferredDate] = useState(todayISO);
  const [timeSlot, setTimeSlot] = useState('10:00 AM – 12:00 PM');
  const [photos, setPhotos] = useState<string[]>([]);
  const [rooms, setRooms] = useState<RoomMeasurement[]>([
    { id: 'rm-init-1', roomName: 'Living Room / Terrace', lengthFt: 16, widthFt: 12, heightFt: 10 },
  ]);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const toggleService = (srv: ServiceType) => {
    setServices((prev) =>
      prev.includes(srv) ? prev.filter((s) => s !== srv) : [...prev, srv]
    );
  };

  const handlePhotoUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotos((prev) => [...prev, reader.result as string]);
      }
    };
    reader.readAsDataURL(file);
  };

  const totalSqFt = calculateTotalAreaSqFt(rooms);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !address.trim()) return;
    submitLeadRequest({
      requestType,
      name: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      mapsPinUrl: mapsPinUrl.trim(),
      serviceTypes: services.length ? services : ['Civil work'],
      description: description.trim(),
      preferredDate,
      timeSlot,
      photoUrls: photos,
      rooms: requestType === 'measurement_request' ? rooms : [],
      totalAreaSqFt: requestType === 'measurement_request' ? totalSqFt : 0,
    });
    setSubmittedSuccess(true);
    setAddress('');
    setDescription('');
    setPhotos([]);
    if (onSubmitted) {
      window.setTimeout(() => onSubmitted(), 1200);
    }
  };

  const handleUseCurrentLocation = () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setMapsPinUrl(
            `https://maps.google.com/?q=${pos.coords.latitude.toFixed(5)},${pos.coords.longitude.toFixed(5)}`
          );
        },
        () => {
          setMapsPinUrl('https://maps.google.com/?q=19.2575,72.8648');
        }
      );
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-neutral-950">
              {t(language, 'navRequest')}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Submit a site inspection enquiry or room-wise dimensions for a formal BOQ estimate.
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-neutral-100 p-1" role="group" aria-label="Request type">
            <button
              type="button"
              onClick={() => {
                setRequestType('site_request');
                setSubmittedSuccess(false);
              }}
              className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap min-h-[38px] ${
                requestType === 'site_request'
                  ? 'bg-black text-white'
                  : 'text-neutral-600 hover:text-black'
              }`}
            >
              {t(language, 'newSiteRequest')}
            </button>
            <button
              type="button"
              onClick={() => {
                setRequestType('measurement_request');
                setSubmittedSuccess(false);
              }}
              className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap min-h-[38px] ${
                requestType === 'measurement_request'
                  ? 'bg-black text-white'
                  : 'text-neutral-600 hover:text-black'
              }`}
            >
              {t(language, 'measurementRequest')}
            </button>
          </div>
        </div>

        {submittedSuccess && (
          <div className="rounded-xl bg-neutral-950 text-white px-4 py-3 text-sm flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-[#FF0000] shrink-0" />
            <span>Request sent to Rahul Mahto! View it in Admin Leads Inbox or wait for visit confirmation.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-800 mb-1">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Client name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm min-h-[44px]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-800 mb-1">Mobile Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile"
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm font-mono-num min-h-[44px]"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-800 mb-1">Site Address (Mumbai / MMR)</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Flat / Society, Street, Suburb"
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm min-h-[44px]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-800 mb-1">Google Maps Pin Link</label>
            <div className="flex gap-2">
              <input
                type="url"
                value={mapsPinUrl}
                onChange={(e) => setMapsPinUrl(e.target.value)}
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs font-mono-num min-h-[44px]"
              />
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-neutral-300 text-xs font-semibold text-neutral-900 hover:bg-neutral-100 min-h-[44px] whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5 text-[#FF0000]" />
                <span>Pin GPS</span>
              </button>
            </div>
          </div>

          {/* Multi-select services */}
          <div>
            <span className="block text-xs font-semibold text-neutral-800 mb-1.5">
              Service Type (Multi-Select)
            </span>
            <div className="flex flex-wrap gap-2">
              {ALL_SERVICE_TYPES.map((srv) => {
                const active = services.includes(srv);
                return (
                  <button
                    key={srv}
                    type="button"
                    onClick={() => toggleService(srv)}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors min-h-[38px] ${
                      active
                        ? 'bg-black text-white border-black'
                        : 'bg-white text-neutral-700 border-neutral-300 hover:bg-neutral-100'
                    }`}
                  >
                    {srv}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Room-wise Measurements when Measurement Request selected */}
          {requestType === 'measurement_request' && (
            <div className="rounded-2xl bg-neutral-50 border border-neutral-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Ruler className="w-4 h-4 text-[#FF0000]" />
                  <h3 className="font-display text-sm font-bold text-neutral-950">
                    Room-Wise Dimensions (ft)
                  </h3>
                </div>
                <span className="font-mono-num text-xs font-bold text-neutral-950">
                  Total: {totalSqFt} sq.ft
                </span>
              </div>

              <div className="space-y-2.5">
                {rooms.map((rm) => (
                  <div
                    key={rm.id}
                    className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end bg-white p-3 rounded-xl border border-neutral-200"
                  >
                    <div className="col-span-2">
                      <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                        Room / Area
                      </label>
                      <input
                        type="text"
                        value={rm.roomName}
                        onChange={(e) =>
                          setRooms((prev) =>
                            prev.map((x) => (x.id === rm.id ? { ...x, roomName: e.target.value } : x))
                          )
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-300 text-xs min-h-[36px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-600 mb-1">L (ft)</label>
                      <input
                        type="number"
                        min={0}
                        value={rm.lengthFt}
                        onChange={(e) =>
                          setRooms((prev) =>
                            prev.map((x) =>
                              x.id === rm.id ? { ...x, lengthFt: Number(e.target.value) || 0 } : x
                            )
                          )
                        }
                        className="w-full px-2 py-1.5 rounded-lg border border-neutral-300 text-xs font-mono-num min-h-[36px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-600 mb-1">W (ft)</label>
                      <input
                        type="number"
                        min={0}
                        value={rm.widthFt}
                        onChange={(e) =>
                          setRooms((prev) =>
                            prev.map((x) =>
                              x.id === rm.id ? { ...x, widthFt: Number(e.target.value) || 0 } : x
                            )
                          )
                        }
                        className="w-full px-2 py-1.5 rounded-lg border border-neutral-300 text-xs font-mono-num min-h-[36px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-600 mb-1">H (ft)</label>
                      <input
                        type="number"
                        min={0}
                        value={rm.heightFt}
                        onChange={(e) =>
                          setRooms((prev) =>
                            prev.map((x) =>
                              x.id === rm.id ? { ...x, heightFt: Number(e.target.value) || 0 } : x
                            )
                          )
                        }
                        className="w-full px-2 py-1.5 rounded-lg border border-neutral-300 text-xs font-mono-num min-h-[36px]"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono-num text-xs font-bold text-neutral-900">
                        {calculateRoomAreaSqFt(rm)} sq.ft
                      </span>
                      {rooms.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setRooms((prev) => prev.filter((x) => x.id !== rm.id))}
                          className="p-1.5 text-neutral-400 hover:text-[#FF0000]"
                          aria-label={`Remove ${rm.roomName}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  setRooms((prev) => [
                    ...prev,
                    {
                      id: `rm-${Date.now()}`,
                      roomName: `Room ${prev.length + 1}`,
                      lengthFt: 12,
                      widthFt: 10,
                      heightFt: 10,
                    },
                  ])
                }
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-black hover:text-[#FF0000]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Another Room</span>
              </button>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-neutral-800 mb-1">
              Problem Description / Scope Notes
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe leakage source, wall condition, or repair requirement..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-800 mb-1">
                Preferred Visit Date
              </label>
              <input
                type="date"
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm font-mono-num min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-800 mb-1">
                Preferred Time Slot
              </label>
              <select
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm bg-white min-h-[44px]"
              >
                <option value="10:00 AM – 12:00 PM">10:00 AM – 12:00 PM</option>
                <option value="12:00 PM – 02:00 PM">12:00 PM – 02:00 PM</option>
                <option value="03:00 PM – 05:00 PM">03:00 PM – 05:00 PM</option>
                <option value="05:00 PM – 07:00 PM">05:00 PM – 07:00 PM</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-neutral-300 bg-white text-xs font-semibold text-neutral-800 cursor-pointer hover:bg-neutral-100 min-h-[44px]">
              <Camera className="w-4 h-4 text-[#FF0000]" />
              <span>Attach Site Photos ({photos.length})</span>
              <input
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
              />
            </label>

            <button
              type="submit"
              className="px-6 py-3 rounded-xl bg-[#FF0000] text-white text-sm font-semibold hover:bg-red-700 min-h-[48px]"
            >
              {t(language, 'submitRequest')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
