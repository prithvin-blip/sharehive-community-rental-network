import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAuth } from '../hooks/useAuth';
import { ArrowLeft, ArrowRight, Camera, Check, Loader2, AlertCircle, Sparkles, AlertTriangle } from 'lucide-react';

const CATEGORIES = ["Hardware", "Electronic Gadgets", "Clothing/Accessories", "Notes/Books", "Vehicles", "Others"];

const DUMMY_ITEMS = [
  "Scientific calculator", "Table lamp", "Shoes", "Cricket Kit", "Lab Coat", 
  "Wrist watch", "Geometry box", "Formal shirt", "Power bank", "Umbrella", 
  "Rain coat", "Bicycle", "Laptop"
];

export function SellFlow() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    title: '',
    category: '',
    images: [] as string[],
    description: '',
    originalPrice: '',
    marketPrice: '',
    condition: 'Good',
    price: '',
    priceType: 'day' as 'hour' | 'day',
    expectations: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isValidatingImage, setIsValidatingImage] = useState(false);
  const [validationFeedback, setValidationFeedback] = useState<{ isRelevant: boolean; reason: string; detectedLabel: string } | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isValidatingDesc, setIsValidatingDesc] = useState(false);
  const [descFeedback, setDescFeedback] = useState<{ isValid: boolean; reason: string; suggestion: string } | null>(null);
  const [descError, setDescError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const titleParam = params.get('title');
    if (titleParam && !formData.title) {
      setFormData(prev => ({ ...prev, title: titleParam }));
    }
  }, [location]);

  const updateForm = (updates: Partial<typeof formData>) => {
    setFormData(prev => ({ ...prev, ...updates }));
  };

  const nextStep = async () => {
    if (step === 3) {
      setDescError(null);
      setDescFeedback(null);
      const text = formData.description.trim();

      // Heuristic Checks (Filter out very short text)
      if (text.length < 15) {
        setDescError("Description is too short! Please write at least 15 characters to explain the condition or specifications.");
        return;
      }

      // Check letter density (block purely repeating special characters or numbers)
      const letterCount = text.replace(/[^a-zA-Z]/g, "").length;
      if (letterCount < 8) {
        setDescError("Description contains too few alphabetical characters. Please use real words to describe the item state.");
        return;
      }

      setIsValidatingDesc(true);
      try {
        const response = await fetch('/api/validate-description', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            description: text,
            title: formData.title,
            category: formData.category
          })
        });

        if (!response.ok) {
          const errData = await response.json();
          throw new Error(errData.error || 'Failed to inspect product description text.');
        }

        const result = await response.json();
        setDescFeedback(result);

        if (result.isValid) {
          setStep(4);
        } else {
          setDescError(result.reason || "This description appears to be irrelevant or containing meaningless characters.");
        }
      } catch (error: any) {
        console.error(error);
        setDescError(error.message || 'Unable to scan description for validation. You can try adjusting the text or checking your internet connection.');
      } finally {
        setIsValidatingDesc(false);
      }
    } else {
      setStep(s => Math.min(s + 1, 6));
    }
  };

  const prevStep = () => {
    setStep(s => Math.max(s - 1, 1));
    // Clear dynamic feedback to avoid sticking
    setDescError(null);
    setDescFeedback(null);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsValidatingImage(true);
    setValidationFeedback(null);
    setValidationError(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        
        try {
          const response = await fetch('/api/validate-image', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              image: dataUrl,
              title: formData.title,
              category: formData.category
            })
          });

          if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error || 'Failed to validate the image.');
          }

          const result = await response.json();
          setValidationFeedback(result);
          
          if (result.isRelevant) {
            updateForm({ images: [...formData.images, dataUrl] });
          } else {
            setValidationError(result.reason || `Mismatched image! We detected a "${result.detectedLabel}", which does not match your listing: "${formData.title}".`);
          }
        } catch (error: any) {
          console.error(error);
          setValidationError(error.message || 'Failed to connect to the image validation service. Please try again.');
        } finally {
          setIsValidatingImage(false);
        }
      };
      if (typeof event.target?.result === 'string') {
        img.src = event.target.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async () => {
    if (!user) return;
    setIsSubmitting(true);
    try {
      await addDoc(collection(db, 'items'), {
        title: formData.title,
        category: formData.category,
        images: formData.images, // Let's just pass empty array or dummy image later
        description: formData.description,
        originalPrice: Number(formData.originalPrice) || null,
        marketPrice: formData.marketPrice ? Number(formData.marketPrice) : null,
        condition: formData.condition,
        price: Number(formData.price),
        priceType: formData.priceType,
        expectations: formData.expectations,
        ownerId: user.id,
        status: 'available',
        createdAt: serverTimestamp()
      });
      navigate('/profile');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'items');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto pt-4 sm:pt-8 px-2 sm:px-0 mb-8 sm:mb-0">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">List an Item</h1>
        <div className="mt-4 flex gap-2">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className={`h-2 flex-1 rounded-full bg-gray-200 overflow-hidden`}>
              {step >= i && (
                <motion.div 
                  layoutId={`step`}
                  className="h-full bg-yellow-400"
                  initial={{ width: 0 }}
                  animate={{ width: "100%" }}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-3xl p-6 sm:p-10 shadow-sm border border-gray-100">
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div>
                <h2 className="text-xl font-bold text-gray-900 mb-4">What are you listing?</h2>
                <select
                  value={formData.title}
                  onChange={(e) => updateForm({ title: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-yellow-400 focus:border-transparent outline-none"
                >
                  <option value="" disabled>Select an item...</option>
                  {DUMMY_ITEMS.map(item => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900 mb-4">Category</h2>
                <div className="grid grid-cols-2 gap-3">
                  {CATEGORIES.map(cat => (
                    <button
                      key={cat}
                      onClick={() => updateForm({ category: cat })}
                      className={`py-3 px-4 rounded-xl text-sm font-medium transition-colors border ${
                        formData.category === cat 
                          ? 'bg-slate-900 text-white border-slate-900' 
                          : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <h2 className="text-xl font-bold text-gray-900 mb-2">Upload Images</h2>
              <p className="text-sm text-gray-500 mb-6">Upload up to 3 images showing the current condition of your item. Images are required.</p>
              
              {formData.images.length > 0 && (
                <div className="flex gap-4 mb-4 overflow-x-auto pb-2">
                  {formData.images.map((img, i) => (
                    <div key={i} className="relative w-24 h-24 flex-shrink-0 rounded-xl overflow-hidden border border-gray-200">
                      <img src={img} alt={`Upload ${i}`} className="w-full h-full object-cover" />
                      <button 
                        onClick={() => {
                          updateForm({ images: formData.images.filter((_, index) => index !== i) });
                          setValidationFeedback(null);
                          setValidationError(null);
                        }}
                        className="absolute top-1 right-1 bg-black/50 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs hover:bg-black/70"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {isValidatingImage ? (
                <div className="border border-yellow-200 bg-yellow-50/30 rounded-3xl p-10 flex flex-col items-center justify-center text-gray-500 animate-pulse">
                  <Loader2 className="w-10 h-10 animate-spin text-yellow-500 mb-4" />
                  <p className="font-semibold text-gray-800 text-sm flex items-center gap-1.5 shadow-sm px-4 py-1.5 bg-white rounded-full border border-yellow-100">
                    <Sparkles className="w-4 h-4 text-yellow-500 animate-bounce" /> Gemini AI Checking Image Relevance...
                  </p>
                  <p className="text-xs text-slate-500 mt-3 text-center max-w-sm">
                    Confirming if the uploaded image matches a <strong>"{formData.title}"</strong> under <strong>"{formData.category}"</strong>.
                  </p>
                </div>
              ) : formData.images.length < 3 ? (
                <label className="border-2 border-dashed border-gray-300 rounded-3xl p-12 flex flex-col items-center justify-center text-gray-400 bg-gray-50 hover:bg-gray-100 transition cursor-pointer">
                  <Camera className="w-12 h-12 mb-4 text-gray-300" />
                  <p className="font-medium text-gray-700">Tap to select photo</p>
                  <p className="text-xs mt-2">from gallery</p>
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                </label>
              ) : null}

              {validationError && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex gap-3 text-red-800 text-sm leading-relaxed">
                  <AlertCircle className="w-5 h-5 flex-shrink-0 text-red-600 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold text-red-900">Image Verification Failed</p>
                    <p className="text-xs text-red-700/95">{validationError}</p>
                  </div>
                </div>
              )}

              {validationFeedback && validationFeedback.isRelevant && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex gap-3 text-emerald-800 text-sm leading-relaxed">
                  <Check className="w-5 h-5 flex-shrink-0 text-emerald-600 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold text-emerald-950">Image Verified Successfully!</p>
                    <p className="text-xs text-emerald-800">
                      AI analysis: Detected <strong>"{validationFeedback.detectedLabel}"</strong> which is a valid match for listing a <strong>"{formData.title}"</strong>. {validationFeedback.reason}
                    </p>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <h2 className="text-xl font-bold text-gray-900 mb-2">Item Description</h2>
              <p className="text-sm text-gray-500 mb-6 font-medium">Mention the model, specifications, and current condition.</p>
              
              <textarea
                value={formData.description}
                onChange={(e) => {
                  updateForm({ description: e.target.value });
                  setDescError(null);
                  setDescFeedback(null);
                }}
                rows={5}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-yellow-400 focus:border-transparent outline-none resize-none font-sans"
                placeholder="E.g., Casio fx-991EX. Barely used, all buttons working perfectly. Minor scratch on the back."
                disabled={isValidatingDesc}
              />

              {isValidatingDesc && (
                <div className="border border-yellow-200 bg-yellow-50/10 rounded-2xl p-5 flex flex-col items-center justify-center text-gray-600 animate-pulse mt-4">
                  <div className="flex items-center gap-2">
                    <Loader2 className="w-5 h-5 animate-spin text-yellow-500" />
                    <span className="font-semibold text-gray-800 text-sm flex items-center gap-1.5 shadow-sm px-3 py-1 bg-white rounded-full border border-yellow-50">
                      <Sparkles className="w-3.5 h-3.5 text-yellow-500" /> Scanning copy with Gemini AI...
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mt-2 text-center">
                    Verifying that description details are high-quality, realistic, and contain helpful item parameters.
                  </p>
                </div>
              )}

              {descError && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex gap-3 text-red-800 text-sm leading-relaxed mt-4">
                  <AlertCircle className="w-5 h-5 flex-shrink-0 text-red-600 mt-0.5" />
                  <div className="space-y-1 my-auto">
                    <p className="font-bold text-red-900 leading-none">Quality Check Triggered</p>
                    <p className="text-xs text-red-700/90 leading-normal mt-1">{descError}</p>
                  </div>
                </div>
              )}

              {descFeedback && descFeedback.isValid && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex gap-3 text-emerald-800 text-sm leading-relaxed mt-4">
                  <Check className="w-5 h-5 flex-shrink-0 text-emerald-600 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold text-emerald-950">Description Verified!</p>
                    <p className="text-xs text-emerald-800/90">This is a valid, descriptive description. {descFeedback.reason}</p>
                  </div>
                </div>
              )}

              {descFeedback && descFeedback.suggestion && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 mt-4">
                  <div className="flex items-center gap-2 text-amber-900 font-bold text-sm mb-2">
                    <Sparkles className="w-4 h-4 text-amber-500 animate-bounce" />
                    <span>Gemini AI Smart Suggestion</span>
                  </div>
                  <p className="text-xs text-amber-800 italic mb-4 leading-relaxed">
                    "{descFeedback.suggestion}"
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      updateForm({ description: descFeedback.suggestion });
                      setDescFeedback(null);
                      setDescError(null);
                    }}
                    className="py-2 px-4 bg-yellow-400 hover:bg-yellow-500 text-slate-900 font-bold text-xs rounded-xl transition shadow-sm flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" /> Auto-use AI Suggestion
                  </button>
                </div>
              )}
            </motion.div>
          )}

          {step === 4 && (
            <motion.div
              key="step4"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <h2 className="text-xl font-bold text-gray-900 mb-2">Pricing Engine</h2>
              <p className="text-sm text-gray-500 mb-6 border-b pb-4">
                Calculate a fair recommended daily rental price for your item based on our market criteria. You can choose to follow it or set your own later.
              </p>

              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">Original Purchase Price (Required)</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-medium">₹</span>
                  <input
                    type="number"
                    min="0"
                    value={formData.originalPrice}
                    onChange={(e) => {
                      const val = e.target.value;
                      updateForm({ originalPrice: Number(val) < 0 ? '0' : val });
                    }}
                    className="w-full pl-8 pr-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-yellow-400 focus:border-transparent outline-none bg-gray-50"
                    placeholder="E.g., 10000"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">Current Market Price (Optional)</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-medium">₹</span>
                  <input
                    type="number"
                    min="0"
                    value={formData.marketPrice}
                    onChange={(e) => {
                      const val = e.target.value;
                      updateForm({ marketPrice: Number(val) < 0 ? '0' : val });
                    }}
                    className="w-full pl-8 pr-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-yellow-400 focus:border-transparent outline-none bg-gray-50"
                    placeholder="If the item's value has changed significantly"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">Condition (Required)</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {['New', 'Excellent', 'Good', 'Fair', 'Poor'].map(cond => (
                    <button
                      key={cond}
                      onClick={() => updateForm({ condition: cond })}
                      className={`py-2 px-3 rounded-xl text-sm font-medium transition-colors border ${
                        formData.condition === cond 
                          ? 'bg-slate-900 text-white border-slate-900' 
                          : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      {cond}
                    </button>
                  ))}
                </div>
              </div>

              {formData.originalPrice && !isNaN(Number(formData.originalPrice)) && (
                <div className="bg-yellow-50/50 border border-yellow-200 rounded-2xl p-5 mt-6">
                  <h3 className="text-sm font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-yellow-500" />
                    Pricing Recommendation
                  </h3>
                  
                  {(() => {
                    const originalPriceNum = Number(formData.originalPrice) || 0;
                    const marketPriceNum = formData.marketPrice ? Number(formData.marketPrice) : 0;
                    const baseValue = marketPriceNum > 0 ? marketPriceNum : originalPriceNum;
                    
                    const conditionFactor = 
                      formData.condition === 'New' ? 1.00 :
                      formData.condition === 'Excellent' ? 0.90 :
                      formData.condition === 'Good' ? 0.75 :
                      formData.condition === 'Fair' ? 0.60 : 0.40;

                    const categoryYield = 
                      formData.category === "Notes/Books" ? 0.01 :
                      formData.category === "Vehicles" ? 0.01 :
                      (formData.category === "Electronic Gadgets" || formData.category === "Hardware") ? 0.015 :
                      0.012;

                    const presentValue = baseValue * conditionFactor;
                    const recommendedRent = Math.round(presentValue * categoryYield);
                    const minFairPrice = Math.round(recommendedRent * 0.80);
                    const maxFairPrice = Math.round(recommendedRent * 1.20);

                    return (
                      <div className="space-y-4 text-sm">
                        <div className="flex justify-between items-center pb-2 border-b border-yellow-200/50">
                          <span className="text-gray-600">Present Item Value</span>
                          <span className="font-semibold text-gray-800">₹{Math.round(presentValue).toLocaleString()}</span>
                        </div>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="bg-white p-3 rounded-xl border border-yellow-100 flex flex-col items-center justify-center text-center">
                            <span className="text-xs text-gray-500 mb-1">Minimum Fair Price</span>
                            <span className="font-bold text-gray-900">₹{minFairPrice} / day</span>
                          </div>
                          <div className="bg-white p-3 rounded-xl border-2 border-yellow-400 flex flex-col items-center justify-center text-center shadow-sm -mt-2 mb-2 sm:mt-0 sm:mb-0 relative">
                            <div className="absolute -top-3 bg-yellow-400 text-xs font-bold px-2 py-0.5 rounded-full text-slate-900">Recommended</div>
                            <span className="text-xs text-gray-500 mt-2 mb-1">Target Rent</span>
                            <span className="font-extrabold text-xl text-gray-900">₹{recommendedRent} <span className="text-sm font-bold text-gray-500">/ day</span></span>
                          </div>
                          <div className="bg-white p-3 rounded-xl border border-yellow-100 flex flex-col items-center justify-center text-center">
                            <span className="text-xs text-gray-500 mb-1">Maximum Fair Price</span>
                            <span className="font-bold text-gray-900">₹{maxFairPrice} / day</span>
                          </div>
                        </div>

                        <div className="pt-2 flex justify-center">
                          <button
                            onClick={() => {
                              updateForm({ price: String(recommendedRent), priceType: 'day' });
                              setStep(5);
                            }}
                            className="text-xs font-bold text-yellow-700 hover:text-yellow-800 bg-yellow-100 hover:bg-yellow-200 py-2 px-4 rounded-lg transition"
                          >
                            Use Recommended Price
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </motion.div>
          )}

          {step === 5 && (
            <motion.div
              key="step5"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <h2 className="text-xl font-bold text-gray-900 mb-2">Pricing Strategy</h2>
              <p className="text-sm text-gray-500 mb-6">Set a fair price for your peers.</p>

              <div className="flex gap-4 p-1 bg-gray-100 rounded-xl mb-6">
                <button
                  onClick={() => updateForm({ priceType: 'hour' })}
                  className={`flex-1 py-2 font-semibold text-sm rounded-lg transition ${
                    formData.priceType === 'hour' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  Per Hour
                </button>
                <button
                  onClick={() => updateForm({ priceType: 'day' })}
                  className={`flex-1 py-2 font-semibold text-sm rounded-lg transition ${
                    formData.priceType === 'day' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  Per Day
                </button>
              </div>

              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-medium">₹</span>
                <input
                  type="number"
                  min="0"
                  value={formData.price}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateForm({ price: Number(val) < 0 ? '0' : val });
                  }}
                  className="w-full pl-8 pr-4 py-4 rounded-xl border border-gray-200 focus:ring-2 focus:ring-yellow-400 focus:border-transparent outline-none text-2xl font-bold bg-gray-50"
                  placeholder="0.00"
                />
              </div>
            </motion.div>
          )}

          {step === 6 && (
            <motion.div
              key="step6"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <h2 className="text-xl font-bold text-gray-900 mb-2">Handling Expectations</h2>
              <p className="text-sm text-gray-500 mb-6">Specify exactly how the item must be treated.</p>
              
              {formData.title === 'Laptop' && (
                <div className="bg-red-50 border border-red-100 rounded-xl p-4 mb-4">
                  <h4 className="font-semibold text-red-800 text-sm mb-1">Mandatory Policy for Laptops</h4>
                  <ul className="text-xs text-red-700 list-disc pl-4 space-y-1">
                    <li>All private files must be encrypted by lender.</li>
                    <li>Borrower cannot download new software.</li>
                    <li>Lender assumes primary data responsibility.</li>
                  </ul>
                </div>
              )}

              <textarea
                value={formData.expectations}
                onChange={(e) => updateForm({ expectations: e.target.value })}
                rows={4}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-yellow-400 focus:border-transparent outline-none resize-none"
                placeholder="E.g., Do not fold the pages, keep away from water."
              />
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-10 flex items-center justify-between pt-6 border-t border-gray-100">
          <button
            onClick={prevStep}
            disabled={step === 1}
            className={`flex items-center gap-2 font-medium transition ${
              step === 1 ? 'text-gray-300 cursor-not-allowed' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <ArrowLeft className="w-5 h-5" />
            Back
          </button>
          
          {step < 6 ? (
            <button
              onClick={nextStep}
              disabled={
                (step === 1 && (!formData.title || !formData.category)) ||
                (step === 2 && (formData.images.length === 0 || isValidatingImage)) ||
                (step === 3 && (!formData.description || isValidatingDesc)) ||
                (step === 4 && (!formData.originalPrice || isNaN(Number(formData.originalPrice)))) ||
                (step === 5 && (!formData.price || isNaN(Number(formData.price))))
              }
              className="flex items-center gap-2 px-6 py-3 bg-slate-900 text-white rounded-xl font-medium hover:bg-slate-800 transition disabled:opacity-50 disabled:cursor-not-allowed shadow"
            >
              {step === 3 && isValidatingDesc ? 'Checking...' : 'Next'}
              {step === 3 && isValidatingDesc ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <ArrowRight className="w-5 h-5" />
              )}
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={isSubmitting || !formData.expectations}
              className="flex items-center gap-2 px-8 py-3 bg-yellow-400 text-slate-900 rounded-xl font-bold hover:bg-yellow-500 transition disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              {isSubmitting ? 'Listing...' : 'List Item'}
              {!isSubmitting && <Check className="w-5 h-5" />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
