
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { drinks } from "../data/drinks";
import "./DrinkCarousel.css";

const STEP = 360 / drinks.length;
const SPEED = 6;
const LOGO = `${import.meta.env.BASE_URL}images/omc-logo.png`;

export default function DrinkCarousel() {
  const [selectedIndex, setSelectedIndex] = useState(null);

  const stageRef = useRef(null);
  const itemRefs = useRef([]);
  const rotationRef = useRef(0);
  const targetRef = useRef(null);
  const selectedRef = useRef(null);
  const focusRef = useRef(drinks.map(() => 0));
  const hoveredRef = useRef(false);
  const nameRef = useRef(null);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobile = window.matchMedia("(max-width: 700px)");
    let lastTime = performance.now();
    let frameId;

    const animate = (now) => {
      const elapsed = Math.min(now - lastTime, 50);
      lastTime = now;
      const ease = reduceMotion.matches ? 1 : 1 - Math.exp(-elapsed / 180);

      if (targetRef.current !== null) {
        rotationRef.current +=
          (targetRef.current - rotationRef.current) * ease;
      } else if (!hoveredRef.current && !reduceMotion.matches) {
        rotationRef.current += (SPEED * elapsed) / 1000;
      }

      const { offsetWidth: width, offsetHeight: height } = stageRef.current;

      itemRefs.current.forEach((item, index) => {
        if (!item) return;

        const angle = ((index * STEP + rotationRef.current) * Math.PI) / 180;
        const depth = Math.cos(angle);
        const orbitX = Math.sin(angle) * width * 0.39;
        const orbitY = depth * height * 0.2;
        const orbitScale = 0.45 + ((depth + 1) / 2) * 0.55;

        const focusX = mobile.matches ? 0 : -width * 0.17;
        const focusY = mobile.matches ? -height * 0.21 : 0;
        const focusScale = Math.min(
          (height * (mobile.matches ? 0.53 : 0.92)) / item.offsetHeight,
          (width * (mobile.matches ? 0.66 : 0.43)) / item.offsetWidth
        );

        const isSelected = index === selectedRef.current;
        const goal = isSelected ? 1 : 0;

        focusRef.current[index] += (goal - focusRef.current[index]) * ease;
        const focus = focusRef.current[index];

        const x = orbitX + (focusX - orbitX) * focus;
        const y = orbitY + (focusY - orbitY) * focus;
        const scale = orbitScale + (focusScale - orbitScale) * focus;

        item.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${scale})`;
        item.style.zIndex = Math.round(
          (depth + 1) * 100 + focus * 1000 + (isSelected ? 2000 : 0)
        );
      });

      frameId = requestAnimationFrame(animate);
    };

    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, []);

  // Keep the popup drink name on one line
  useLayoutEffect(() => {
    if (selectedIndex === null) return;

    const fitName = () => {
      const heading = nameRef.current;
      if (!heading || !heading.firstElementChild) return;

      heading.style.fontSize = "";

      const available = heading.clientWidth;
      const needed = heading.firstElementChild.offsetWidth;

      if (needed > available) {
        const size = parseFloat(getComputedStyle(heading).fontSize);
        heading.style.fontSize = `${size * (available / needed) * 0.96}px`;
      }
    };

    fitName();
    document.fonts.load('1em "Bristol"').then(fitName, fitName);

    window.addEventListener("resize", fitName);
    return () => window.removeEventListener("resize", fitName);
  }, [selectedIndex]);

  // Ease a floating drink back to upright
  const settleDrink = (index) => {
    const item = itemRefs.current[index];
    if (!item) return;

    const image = item.firstElementChild;
    if (!image) return;

    const { translate, rotate } = getComputedStyle(image);

    image.animate(
      [
        { translate, rotate },
        { translate: "0px 0px", rotate: "0deg" },
      ],
      { duration: 500, easing: "ease-out" }
    );
  };

  const selectDrink = (index) => {
    const previous = selectedRef.current;

    if (previous !== null && previous !== index) {
      settleDrink(previous);
    }

    const current = rotationRef.current;
    const difference =
      ((((-index * STEP - current) % 360) + 540) % 360) - 180;

    targetRef.current = current + difference;
    selectedRef.current = index;
    setSelectedIndex(index);
  };

  // Close when clicking empty space or pressing Escape
  useEffect(() => {
    if (selectedIndex === null) return;

    const close = () => {
      settleDrink(selectedIndex);
      targetRef.current = null;
      selectedRef.current = null;
      hoveredRef.current = false;
      setSelectedIndex(null);
    };

    const handleClick = (event) => {
      if (!event.target.closest(".carousel__item, .carousel__panel")) {
        close();
      }
    };

    const handleKey = (event) => {
      if (event.key === "Escape") close();
    };

    document.addEventListener("click", handleClick);
    document.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("click", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [selectedIndex]);

  // Only a real mouse pauses the spinning
  const handlePointer = (event, isHovering) => {
    if (event.pointerType === "mouse") {
      hoveredRef.current = isHovering;
    }
  };

  const selected =
    selectedIndex === null ? null : drinks[selectedIndex];

  return (
    <section className={`carousel ${selected ? "has-selection" : ""}`}>
      <div className="carousel__header">
        <img className="carousel__logo" src={LOGO} alt="One More Cup" />
      </div>

      <h1 className="carousel__title">CHOOSE YOUR CUP</h1>

      <div className="carousel__stage" ref={stageRef}>
        {drinks.map((drink, index) => (
          <button
            key={drink.id}
            type="button"
            ref={(element) => {
              itemRefs.current[index] = element;
            }}
            className={`carousel__item ${
              index === selectedIndex ? "is-selected" : ""
            }`}
            onClick={() => selectDrink(index)}
            onPointerEnter={(event) => handlePointer(event, true)}
            onPointerLeave={(event) => handlePointer(event, false)}
            aria-label={drink.name}
            aria-pressed={index === selectedIndex}
          >
            <img src={drink.image} alt="" draggable="false" />
          </button>
        ))}

        {selected && (
          <div key={selected.id} className="carousel__panel" aria-live="polite">
            <h2 className="carousel__name" ref={nameRef}>
              <span>{selected.name}</span>
            </h2>

            <p className="carousel__description">
              {selected.description.toLowerCase()}
            </p>

            <p className="carousel__prices">
              {selected.price.hot !== null && (
                <span>hot rm{selected.price.hot}</span>
              )}

              {selected.price.cold !== null && (
                <span>cold rm{selected.price.cold}</span>
              )}
            </p>
          </div>
        )}
      </div>

      <p className="carousel__hint">found your cup? tap it!</p>
    </section>
  );
}
