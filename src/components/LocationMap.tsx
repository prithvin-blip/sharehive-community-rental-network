import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { MapPin, AlertCircle, Loader } from 'lucide-react';

// Fix for default Leaflet icon not showing in React properly
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

interface LocationMapProps {
  locationName: string;
}

export function LocationMap({ locationName }: LocationMapProps) {
  const [coordinates, setCoordinates] = useState<[number, number] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isUrl, setIsUrl] = useState<boolean>(false);

  useEffect(() => {
    async function geocode() {
      if (!locationName.trim()) {
        setCoordinates(null);
        setIsUrl(false);
        setError(null);
        return;
      }

      // Check if it's a URL
      if (locationName.startsWith('http://') || locationName.startsWith('https://')) {
        setIsUrl(true);
        setError(null);
        setCoordinates(null);
        return;
      }
      
      setIsUrl(false);

      try {
        setLoading(true);
        setError(null);
        
        const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(locationName)}&limit=1`);
        
        if (!response.ok) {
          throw new Error('Geocoding failed');
        }
        
        const data = await response.json();
        
        if (data && data.length > 0) {
          setCoordinates([parseFloat(data[0].lat), parseFloat(data[0].lon)]);
        } else {
          setError(`Could not find "${locationName}". Please provide a more specific address or paste a Google Maps link.`);
          setCoordinates(null);
        }
      } catch (err) {
        console.error('Error fetching location:', err);
        setError('Error loading map data.');
      } finally {
        setLoading(false);
      }
    }
    
    const timeout = setTimeout(() => {
      geocode();
    }, 800);
    
    return () => clearTimeout(timeout);
  }, [locationName]);
  
  if (loading) {
    return (
      <div className="w-full h-48 bg-indigo-50/50 rounded-xl flex flex-col items-center justify-center border border-indigo-100 text-indigo-500 gap-3">
        <Loader className="w-6 h-6 animate-spin" />
        <span className="text-sm font-medium">Validating location...</span>
      </div>
    );
  }
  
  if (isUrl) {
    return (
      <a 
        href={locationName}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full h-32 bg-emerald-50 text-emerald-700 font-medium rounded-xl text-sm hover:bg-emerald-100 transition flex flex-col justify-center items-center gap-2 border border-emerald-200 p-4 text-center shadow-sm"
      >
        <MapPin className="w-6 h-6 mb-1 text-emerald-600" /> 
        <div>Location Link Provided</div>
        <div className="text-xs opacity-80 underline mt-1">Click to open map link in new tab</div>
      </a>
    );
  }

  if (error || !coordinates) {
    if (!locationName) return null; // Don't show anything if empty
    return (
      <a 
        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(locationName)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full h-auto min-h-[8rem] bg-amber-50 text-amber-800 font-medium rounded-xl text-sm hover:bg-amber-100 transition flex flex-col justify-center items-center gap-2 border border-amber-200 p-4 text-center"
      >
        <AlertCircle className="w-6 h-6 mb-1 text-amber-600 opacity-80" /> 
        <div>{error || 'Map preview unavailable'}</div>
        <div className="text-xs opacity-75 underline mt-1 text-amber-700">Search on Google Maps instead</div>
      </a>
    );
  }
  
  return (
    <div className="w-full mb-3 rounded-xl overflow-hidden border border-gray-200 shadow-sm relative z-0">
      <div className="h-48 w-full z-0 relative bg-gray-50">
        <MapContainer 
          center={coordinates} 
          zoom={15} 
          scrollWheelZoom={false}
          className="h-full w-full absolute inset-0 z-0"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker position={coordinates}>
            <Popup>
              {locationName}
            </Popup>
          </Marker>
        </MapContainer>
      </div>
      <a 
        href={`https://www.google.com/maps/search/?api=1&query=${coordinates[0]},${coordinates[1]}`}
        target="_blank"
        rel="noopener noreferrer" 
        className="w-full bg-indigo-600 text-white font-medium py-3 px-4 text-sm hover:bg-indigo-700 transition flex justify-center items-center gap-2"
      >
        <MapPin className="w-4 h-4" /> Open precise location in Google Maps
      </a>
    </div>
  );
}
