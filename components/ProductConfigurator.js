"use client";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { Icon } from "./Icons";
import { calculateCarpetPrice } from "../lib/pricing";
import {
  detailKey,
  parseDetailEntries,
  parseRoomPreview,
} from "../lib/variantDetails";
import { isAlmostSoldOut, discountPercent } from "../lib/sale";
import StoreImage from "./StoreImage";
import { parseGalleryImages } from "../lib/productGallery";
import { trackEvent } from "../lib/analytics";

const RoomPreviewStudio = dynamic(() => import("./RoomPreviewStudio"), {
  ssr: false,
  loading: () => null,
});

export default function ProductConfigurator({ product }) {
  const rawVariants = product.variants || [],
    options = product.productOptions || {
      patternEnabled: true,
      thicknessEnabled: false,
      thicknesses: [],
      simpleProductEnabled: false,
      simpleVariantSku: "",
    },
    activeVariants = options.simpleProductEnabled
      ? rawVariants.filter((v) => v.sku === options.simpleVariantSku)
      : rawVariants,
    initial = activeVariants[0] || null,
    thicknesses = options.thicknessEnabled ? options.thicknesses || [] : [];
  const initialWidth =
      product.customSizeWidthMode === "fixed"
        ? Number(product.customSizeFixedWidth)
        : Number(product.customSizeMinWidth || 0.5),
    initialLength =
      product.customSizeLengthMode === "fixed"
        ? Number(product.customSizeFixedLength)
        : Number(product.customSizeMinLength || 0.5);
  const [selectedColor, setSelectedColor] = useState(
      initial?.color || "افتراضي",
    ),
    [selectedPattern, setSelectedPattern] = useState(
      initial?.pattern || "النقشة الأصلية",
    ),
    [selectedSize, setSelectedSize] = useState(initial?.size || ""),
    [selectedThickness, setSelectedThickness] = useState(
      thicknesses[0]?.label || "",
    ),
    [customMode, setCustomMode] = useState(options.simpleProductEnabled),
    [customWidth, setCustomWidth] = useState(initialWidth),
    [customLength, setCustomLength] = useState(initialLength),
    [qty, setQty] = useState(1),
    [msg, setMsg] = useState(""),
    [selectedGallery, setSelectedGallery] = useState(null),
    [zoomOpen, setZoomOpen] = useState(true),
    [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });
  const colors = useMemo(() => {
    const map = new Map();
    for (const v of activeVariants) {
      const key = v.color || "افتراضي";
      if (!map.has(key))
        map.set(key, { name: key, hex: v.colorHex || "#c9b99b" });
    }
    return [...map.values()];
  }, [activeVariants]);
  const patterns = useMemo(
    () => [
      ...new Set(
        activeVariants
          .filter(
            (v) => !selectedColor || (v.color || "افتراضي") === selectedColor,
          )
          .map((v) => v.pattern || "النقشة الأصلية"),
      ),
    ],
    [activeVariants, selectedColor],
  );
  const sizes = useMemo(
    () => [
      ...new Set(
        activeVariants
          .filter(
            (v) =>
              (!selectedColor || (v.color || "افتراضي") === selectedColor) &&
              (!selectedPattern ||
                (v.pattern || "النقشة الأصلية") === selectedPattern),
          )
          .map((v) => v.size),
      ),
    ],
    [activeVariants, selectedColor, selectedPattern],
  );
  const selectedVariant =
    activeVariants.find(
      (v) =>
        (v.color || "افتراضي") === selectedColor &&
        (v.pattern || "النقشة الأصلية") === selectedPattern &&
        v.size === selectedSize,
    ) ||
    activeVariants.find(
      (v) =>
        (v.color || "افتراضي") === selectedColor &&
        (v.pattern || "النقشة الأصلية") === selectedPattern,
    ) ||
    initial;
  const comboVariant =
    activeVariants.find(
      (v) =>
        (v.color || "افتراضي") === selectedColor &&
        (v.pattern || "النقشة الأصلية") === selectedPattern &&
        v.image,
    ) ||
    selectedVariant ||
    initial;
  const galleryImages = useMemo(() => parseGalleryImages(product.gallery || []), [product.gallery]);
  const shownImage = selectedGallery?.src || comboVariant?.image || product.image;
  const roomPreviewImage = parseRoomPreview(product.gallery || [])?.image || "";
  const detailImages = useMemo(
    () => parseDetailEntries(product.gallery || []),
    [product.gallery],
  );
  const detailImage =
    detailImages.get(
      detailKey(
        selectedColor === "افتراضي" ? "" : selectedColor,
        selectedPattern === "النقشة الأصلية" ? "" : selectedPattern,
      ),
    ) || shownImage;
  const customSize = `${customWidth}x${customLength}`;
  const thickness =
      thicknesses.find((x) => x.label === selectedThickness) ||
      thicknesses[0] ||
      null,
    selectedRate = thickness
      ? Number(thickness.price)
      : Number(selectedVariant?.price);
  const selectedPricing = selectedVariant
    ? calculateCarpetPrice(
        customMode ? customSize : selectedVariant.size,
        selectedRate,
      )
    : null;
  const fallbackRate = thickness
    ? Number(thickness.price)
    : Number(product.basePrice || 0);
  const previousPricing =
    !thickness &&
    selectedVariant &&
    Number(product.compareAt) > Number(selectedVariant.price)
      ? calculateCarpetPrice(
          customMode ? customSize : selectedVariant.size,
          product.compareAt,
        )
      : null;
  const discounted =
    previousPricing &&
    selectedPricing &&
    previousPricing.total > selectedPricing.total;
  const discountLabel = discounted
    ? discountPercent(selectedPricing.total, previousPricing.total)
    : null;
  const maxQty = Math.min(10, selectedVariant?.stock || 1);
  function chooseColor(c) {
    setSelectedColor(c.name);
    const first = activeVariants.find((v) => (v.color || "افتراضي") === c.name);
    if (first) {
      setSelectedPattern(first.pattern || "النقشة الأصلية");
      setSelectedSize(first.size);
    }
    setQty(1);
    setMsg("");
    setZoomOpen(true);
  }
  function choosePattern(pattern) {
    setSelectedPattern(pattern);
    const first = activeVariants.find(
      (v) =>
        (v.color || "افتراضي") === selectedColor &&
        (v.pattern || "النقشة الأصلية") === pattern,
    );
    if (first) setSelectedSize(first.size);
    setQty(1);
    setMsg("");
    setZoomOpen(true);
  }
  function moveZoom(e) {
    const r = e.currentTarget.getBoundingClientRect();
    setZoomPos({
      x: Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100)),
    });
  }
  function choosePreviewSize(size) {
    setCustomMode(false);
    setSelectedSize(size);
    setQty(1);
    setMsg("");
  }
  function orderNow() {
    add();
    if (selectedVariant && selectedPricing) window.location.assign("/checkout");
  }
  function add() {
    if (!selectedVariant || !selectedPricing)
      return setMsg("اختر مقاساً صحيحاً أولاً.");
    const widthValid =
      product.customSizeWidthMode === "fixed"
        ? customWidth === Number(product.customSizeFixedWidth)
        : customWidth >= Number(product.customSizeMinWidth) &&
          customWidth <= Number(product.customSizeMaxWidth);
    const lengthValid =
      product.customSizeLengthMode === "fixed"
        ? customLength === Number(product.customSizeFixedLength)
        : customLength >= Number(product.customSizeMinLength) &&
          customLength <= Number(product.customSizeMaxLength);
    if (customMode && (!widthValid || !lengthValid))
      return setMsg("القياس الخاص خارج الحدود المتاحة.");
    if (options.thicknessEnabled && !thickness)
      return setMsg("اختر السماكة أولاً.");
    const cart = JSON.parse(localStorage.getItem("atabeh_cart") || "[]");
    const found = cart.find(
      (x) =>
        x.variantId === selectedVariant.id &&
        Number(x.customWidth || 0) === Number(customMode ? customWidth : 0) &&
        Number(x.customLength || 0) === Number(customMode ? customLength : 0) &&
        String(x.thickness || "") === String(thickness?.label || ""),
    );
    if (qty + (found?.quantity || 0) > maxQty)
      return setMsg(`المتاح من هذا المقاس ${maxQty} فقط.`);
    if (found) {
      found.quantity += qty;
      if (discounted) found.oldUnitPrice = previousPricing.total;
    } else
      cart.push({
        productId: product.id,
        variantId: selectedVariant.id,
        quantity: qty,
        productName: product.name,
        image: shownImage,
        size: customMode ? customSize : selectedVariant.size,
        ...(customMode ? { customWidth, customLength } : {}),
        color: selectedVariant.color || "",
        pattern: options.patternEnabled ? selectedVariant.pattern || "" : "",
        ...(thickness ? { thickness: thickness.label } : {}),
        area: selectedPricing.area,
        pricePerSqM: selectedPricing.rate,
        unitPrice: selectedPricing.total,
        ...(discounted ? { oldUnitPrice: previousPricing.total } : {}),
      });
    localStorage.setItem("atabeh_cart", JSON.stringify(cart));
    trackEvent("add_to_cart",{product_id:product.id,variant_id:selectedVariant.id,quantity:qty,value:selectedPricing.total});
    window.dispatchEvent(new Event("atabeh-cart-updated"));
    setMsg("تمت الإضافة إلى السلة");
  }
  return (
    <div className="product-configurator product-configurator-v5">
      <div className="product-gallery-v5">
        <div
          className="product-main-image product-main-image-v5 product-zoom-stage"
          onPointerMove={moveZoom}
        >
          {discountLabel !== null && (
            <span
              className="atabeh-detail-discount-v34"
              aria-label={`خصم ${discountLabel} بالمئة`}
            >
              خصم <bdi dir="ltr">{discountLabel}%</bdi>
            </span>
          )}
          <StoreImage
            key={shownImage}
            src={shownImage}
            alt={`${product.name} - ${selectedColor} - ${selectedPattern}`}
            fill
            priority
            sizes="(max-width: 900px) 100vw, 55vw"
          />
          <button
            type="button"
            className={`zoom-detail-button ${zoomOpen ? "active" : ""}`}
            onClick={() => setZoomOpen((v) => !v)}
            aria-pressed={zoomOpen}
            aria-label={
              zoomOpen ? "إخفاء تفاصيل النسيج" : "إظهار تفاصيل النسيج"
            }
            title={zoomOpen ? "إخفاء تفاصيل النسيج" : "إظهار تفاصيل النسيج"}
          >
            {zoomOpen ? "×" : "⌕"}
          </button>
          {zoomOpen && (
            <div
              className="carpet-zoom-bubble"
              aria-label="تفاصيل مقرّبة لنسيج السجادة"
            >
              <span className="texture-bubble-label">تفاصيل النسيج</span>
              <img
                src={detailImage}
                alt={`تفاصيل نسيج ${product.name} - ${selectedColor} - ${selectedPattern}`}
                loading="lazy"
                decoding="async"
                style={{ objectPosition: `${zoomPos.x}% ${zoomPos.y}%` }}
              />
            </div>
          )}
        </div>
        {galleryImages.length > 0 && <div className="gallery-thumbs-v5" aria-label="صور المنتج">{galleryImages.map((image,index)=><button type="button" key={`${image.src}-${index}`} className={selectedGallery?.src===image.src?'active':''} onClick={()=>setSelectedGallery(image)} aria-label={image.alt}><img src={image.src} alt={image.alt} loading="lazy" decoding="async"/></button>)}</div>}
      </div>
      <div className="product-config-panel product-config-panel-v5">
        <div className="product-breadcrumb-v5">
          <span>{product.category?.name}</span>
          <span>›</span>
          <span>{product.name}</span>
        </div>
        <h1 className="product-title">{product.name}</h1>
        {(product.subtitle || product.color) && <p className="product-subtitle">{[product.subtitle,product.color].filter(Boolean).join(" · ")}</p>}
        <div className="product-price-row">
          <div
            key={selectedVariant?.id || "base"}
            aria-live="polite"
            className="price product-price product-price-v5"
          >
            {selectedPricing
              ? `${selectedPricing.total} ₪`
              : `${fallbackRate} ₪/م²`}
          </div>
          {discounted && (
            <div className="product-savings-box">
              <span>
                وفّرت {previousPricing.total - selectedPricing.total} ₪
              </span>
              <strong>
                <bdi dir="ltr">-{discountLabel}%</bdi>
              </strong>
              <del>{previousPricing.total} ₪</del>
            </div>
          )}
        </div>
        {selectedPricing && (
          <div className="price-breakdown">
            <b>{selectedPricing.area.toFixed(2)} م²</b>
            <span>×</span>
            <span>{selectedPricing.rate} ₪/م²</span>
            <span>=</span>
            <strong>{selectedPricing.total} ₪</strong>
          </div>
        )}
        <p className="product-description-v5">{product.description}</p>
        {!options.simpleProductEnabled && (
          <div className="variant-choice-grid variant-choice-grid-v5">
            {colors.length > 0 && (
              <div className="product-option compact-option">
                <div className="option-heading">
                  <strong>اللون</strong>
                  <span>{selectedColor}</span>
                </div>
                <div className="color-swatches">
                  {colors.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      className={`color-swatch ${selectedColor === c.name ? "selected" : ""}`}
                      style={{ "--swatch": c.hex }}
                      onClick={() => chooseColor(c)}
                      aria-label={`لون ${c.name}`}
                    >
                      <span />
                    </button>
                  ))}
                </div>
              </div>
            )}
            {options.patternEnabled && patterns.length > 0 && (
              <div className="product-option compact-option">
                <div className="option-heading">
                  <strong>النقشة</strong>
                  <span>{selectedPattern}</span>
                </div>
                <div className="pattern-swatches">
                  {patterns.map((pattern, i) => (
                    <button
                      key={pattern}
                      type="button"
                      className={`pattern-swatch p${i % 4} ${selectedPattern === pattern ? "selected" : ""}`}
                      onClick={() => choosePattern(pattern)}
                    >
                      <span className="pattern-icon" />
                      {pattern}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        {options.thicknessEnabled && (
          <div className="field size-select-v5">
            <label>السماكة</label>
            <div className="customer-size-buttons">
              {thicknesses.map((item) => (
                <button
                  type="button"
                  key={item.label}
                  className={selectedThickness === item.label ? "selected" : ""}
                  onClick={() => {
                    setSelectedThickness(item.label);
                    setQty(1);
                    setMsg("");
                  }}
                >
                  {item.label}
                  <small>{Number(item.price)} ₪/م²</small>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="field size-select-v5">
          <label>
            {options.simpleProductEnabled ? "القياس المطلوب" : "المقاس"}
          </label>
          {!options.simpleProductEnabled && (
            <div className="customer-size-buttons">
              {sizes.map((size) => (
                <button
                  type="button"
                  key={size}
                  className={
                    !customMode && selectedSize === size ? "selected" : ""
                  }
                  onClick={() => {
                    setCustomMode(false);
                    setSelectedSize(size);
                    setQty(1);
                    setMsg("");
                  }}
                >
                  {size} م
                </button>
              ))}
              {product.customSizeEnabled && (
                <button
                  type="button"
                  className={customMode ? "selected" : ""}
                  onClick={() => {
                    setCustomMode(true);
                    setQty(1);
                    setMsg("");
                  }}
                >
                  قياس خاص
                </button>
              )}
            </div>
          )}
          {!options.simpleProductEnabled && !sizes.length && (
            <span className="small">لا توجد مقاسات متاحة.</span>
          )}
          {customMode && (
            <div className="custom-measure-panel">
              <strong>حدد القياس المطلوب بالمتر</strong>
              <div>
                <label>
                  العرض
                  {product.customSizeWidthMode === "fixed" ? (
                    <span className="fixed-measure-value">
                      {Number(product.customSizeFixedWidth)} م (ثابت)
                    </span>
                  ) : (
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min={Number(product.customSizeMinWidth)}
                      max={Number(product.customSizeMaxWidth)}
                      value={customWidth}
                      onChange={(e) => {
                        setCustomWidth(Number(e.target.value));
                        setMsg("");
                      }}
                    />
                  )}
                </label>
                <span>×</span>
                <label>
                  الطول
                  {product.customSizeLengthMode === "fixed" ? (
                    <span className="fixed-measure-value">
                      {Number(product.customSizeFixedLength)} م (ثابت)
                    </span>
                  ) : (
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min={Number(product.customSizeMinLength)}
                      max={Number(product.customSizeMaxLength)}
                      value={customLength}
                      onChange={(e) => {
                        setCustomLength(Number(e.target.value));
                        setMsg("");
                      }}
                    />
                  )}
                </label>
              </div>
              <small>
                {product.customSizeWidthMode === "fixed"
                  ? `العرض ثابت ${Number(product.customSizeFixedWidth)} م`
                  : `العرض ${Number(product.customSizeMinWidth)}–${Number(product.customSizeMaxWidth)} م`}
                ،{" "}
                {product.customSizeLengthMode === "fixed"
                  ? `الطول ثابت ${Number(product.customSizeFixedLength)} م`
                  : `الطول ${Number(product.customSizeMinLength)}–${Number(product.customSizeMaxLength)} م`}
                .
              </small>
            </div>
          )}
          <span className="small">السعر حسب المساحة، مقرب لأقرب 5 ₪.</span>
        </div>
        {selectedVariant ? (
          <div
            className={`availability-row availability-row-v5 ${isAlmostSoldOut(selectedVariant.stock) ? "availability-low" : ""}`}
          >
            <span className="availability-dot" />
            <div>
              <b>
                {isAlmostSoldOut(selectedVariant.stock)
                  ? "أوشك على النفاد"
                  : "متوفر"}
              </b>
              <small>
                {isAlmostSoldOut(selectedVariant.stock)
                  ? `باقي ${selectedVariant.stock} من هذا المقاس`
                  : `المخزون: ${selectedVariant.stock}`}
              </small>
            </div>
          </div>
        ) : (
          <div className="inline-warning">
            لا توجد مقاسات متاحة لهذا المنتج بعد.
          </div>
        )}
        <div className="buy-row-v5">
          {discounted && (
            <div className="mobile-sticky-sale-price">
              <del>{previousPricing.total} ₪</del>
              <strong>{selectedPricing.total} ₪</strong>
            </div>
          )}
          <div className="qty-stepper-v5">
            <button
              type="button"
              aria-label="تقليل الكمية"
              disabled={qty <= 1}
              onClick={() => setQty(Math.max(1, qty - 1))}
            >
              −
            </button>
            <span>{qty}</span>
            <button
              type="button"
              aria-label="زيادة الكمية"
              disabled={qty >= maxQty}
              onClick={() => setQty(Math.min(maxQty, qty + 1))}
            >
              +
            </button>
          </div>
          <button
            className={`btn btn-primary product-add-btn ${msg === "تمت الإضافة إلى السلة" ? "just-added" : ""}`}
            onClick={add}
            disabled={!selectedVariant || !selectedPricing}
          >
            <Icon name="bag" size={19} />{" "}
            {selectedVariant ? "أضف إلى السلة" : "أضف مقاساً أولاً"}
          </button>
        </div>
        <a data-analytics-event="whatsapp_click" data-analytics-label="custom_size" className="btn btn-outline product-custom-whatsapp" target="_blank" rel="noopener noreferrer" href={`https://wa.me/972599085646?text=${encodeURIComponent(`مرحباً، أريد سجادة حسب الطلب: ${product.name}، القياس ${customMode?customSize:selectedSize||'غير محدد'}، https://atabeh.ps/product/${product.slug}`)}`}>حسب الطلب عبر واتساب</a>
        <RoomPreviewStudio
          product={product}
          roomPreviewImage={roomPreviewImage}
          sizes={sizes}
          activeSize={customMode ? customSize : selectedSize}
          onSizeChange={choosePreviewSize}
          onOrder={orderNow}
        />
        {msg && (
          <p className="notice inline-notice" role="status">
            {msg}
          </p>
        )}
      </div>
    </div>
  );
}
