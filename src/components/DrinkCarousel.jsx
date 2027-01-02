import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { drinks } from "../data/drinks";
import "./DrinkCarousel.css";

const STEP = 360 / drinks.length; // degrees between neighbouring drinks
const SPEED = 6; // degrees per second (one full turn takes 60 seconds)
const MAX_FLING = 220; // fastest spin after a swipe, degrees per second
const DRAG_BOOST = 1.2; // higher = the drinks turn further for each swipe
const GLIDE = 550; // milliseconds: higher = a longer glide after letting go
const DRAG_START = 8; // pixels a finger must move before it counts as a swipe
const LOGO = `${import.meta.env.BASE_URL}images/omc-logo.png`;
const NAME_FONT = '1em "Qadrian"';
const BACK_SCALE = 0.4; // size of the back drink compared with the front one
const FRONT_SPACE = 12; // degrees of extra breathing room around the front

// An oval is not a circle: equal angles would bunch the drinks at the sides.
// This measures along the oval so that they are spaced evenly instead.
// "flatness" is the oval's height divided by its width.
function measureOval(flatness) {
  const lengths = [0]; // distance travelled after each degree

  for (let degree = 1; degree <= 360; degree++) {
    const angle = ((degree - 0.5) * Math.PI) / 180;
    const piece = Math.hypot(Math.cos(angle), flatness * Math.sin(angle));
    lengths.push(lengths[degree - 1] + piece);
  }

  return lengths;
}

// Turns an evenly spaced position (0 to 360) into an angle on the oval
function angleOnOval(position, lengths) {
  const wrapped = ((position % 360) + 360) % 360;
  const distance = (wrapped / 360) * lengths[360];
  let degree = 1;
  while (degree < 360 && lengths[degree] < distance) degree++;

  const part =
    (distance - lengths[degree - 1]) / (lengths[degree] - lengths[degree - 1]);
  return ((degree - 1 + part) * Math.PI) / 180;
}

export default function DrinkCarousel() {
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  // Refs hold values that change during animation without re-rendering
  const stageRef = useRef(null);
  const itemRefs = useRef([]);
  const rotationRef = useRef(0);
  const targetRef = useRef(null); // angle to turn to after a click
  const selectedRef = useRef(null);
  const focusRef = useRef(drinks.map(() => 0)); // 0 = in orbit, 1 = enlarged
  const velocityRef = useRef(SPEED); // current spin speed
  const hoveredRef = useRef(false);
  const dragRef = useRef(null); // details of the current swipe or drag
  const ignoreClickRef = useRef(false); // true just after a swipe
  const hoverLockRef = useRef(null); // stops hover pausing right after a drag
  const nameRef = useRef(null); // drink name in the popup
  const titleRef = useRef(null);
  const dragRadiusRef = useRef(0); // makes the front drink follow the finger

  // On phones, size the title to fill 90% of the screen width
  useLayoutEffect(() => {
    const mobile = window.matchMedia("(max-width: 700px)");

    const fitTitle = () => {
      const heading = titleRef.current;
      if (!heading) return;

      heading.style.fontSize = ""; // start from the size set in CSS
      if (!mobile.matches) return;

      const size = parseFloat(getComputedStyle(heading).fontSize);
      const needed = heading.firstElementChild.offsetWidth;
      const fitted = (size * heading.clientWidth * 0.9) / needed;
      heading.style.fontSize = `${Math.min(fitted, 96)}px`;
    };

    fitTitle();
    // Measure again once the Gorillaz font has loaded
    document.fonts.load('1em "Gorillaz 1"').then(fitTitle, fitTitle);
    window.addEventListener("resize", fitTitle);
    return () => window.removeEventListener("resize", fitTitle);
  }, []);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobile = window.matchMedia("(max-width: 700px)");
    let lastTime = performance.now();
    let frameId;
    let flatness = null;
    let ovalLengths = null;

    // Download the drink name font early, ready for the first tap
    document.fonts.load(NAME_FONT).catch(() => {});

    const animate = (now) => {
      const elapsed = Math.max(0, Math.min(now - lastTime, 50));
      lastTime = now;
      const ease = reduceMotion.matches ? 1 : 1 - Math.exp(-elapsed / 180);
      const isHeld = dragRef.current?.active;
      const isHovered = hoveredRef.current && !hoverLockRef.current;

      if (targetRef.current !== null) {
        rotationRef.current +=
          (targetRef.current - rotationRef.current) * ease;
      } else if (!isHeld && !isHovered && !reduceMotion.matches) {
        // After a swipe, ease from the swipe speed back to the normal speed
        velocityRef.current +=
          (SPEED - velocityRef.current) * (1 - Math.exp(-elapsed / GLIDE));
        rotationRef.current += (velocityRef.current * elapsed) / 1000;
      }

      const { offsetWidth: width, offsetHeight: height } = stageRef.current;

      // Size of the oval: wide and flat
      const radiusX = width * (mobile.matches ? 0.41 : 0.4);
      const radiusY = mobile.matches
        ? Math.min(width * 0.16, height * 0.18)
        : height * 0.2;

      // Only measure the oval again if its shape has changed
      if (radiusY / radiusX !== flatness) {
        flatness = radiusY / radiusX;
        ovalLengths = measureOval(flatness);
      }
      dragRadiusRef.current =
        ((radiusX * ovalLengths[360]) / 360) *
        (1 + (FRONT_SPACE * Math.PI) / 180);

      // Measure once per frame (all drinks are the same size), which is
      // much lighter on phones than measuring each one
      const itemWidth = itemRefs.current[0].offsetWidth;
      const itemHeight = itemRefs.current[0].offsetHeight;

      itemRefs.current.forEach((item, index) => {
        // Where the drink sits in the orbit
        const position = index * STEP + rotationRef.current;
        // Nudge neighbours away from the front drink so it has room
        const spaced =
          position + FRONT_SPACE * Math.sin((position * Math.PI) / 180);
        const angle = angleOnOval(spaced, ovalLengths);
        const depth = Math.cos(angle); // 1 = front, -1 = back
        const orbitX = Math.sin(angle) * radiusX;
        // Lifted slightly, because the big front drink hangs lower
        const orbitY = depth * radiusY - itemHeight * 0.15;
        // Cubed, so drinks grow much faster as they reach the front
        const nearness = (depth + 1) / 2; // 0 = back, 1 = front
        const orbitScale = BACK_SCALE + (1 - BACK_SCALE) * nearness ** 3;

        // Where it goes when selected: left of the panel on desktop,
        // above the panel on mobile
        const focusX = mobile.matches ? 0 : -width * 0.17;
        const focusY = mobile.matches ? -height * 0.21 : 0;
        const focusScale = Math.min(
          (height * (mobile.matches ? 0.53 : 0.92)) / itemHeight,
          (width * (mobile.matches ? 0.66 : 0.43)) / itemWidth
        );

        // Blend smoothly between the two positions
        const isSelected = index === selectedRef.current;
        const goal = isSelected ? 1 : 0;
        focusRef.current[index] += (goal - focusRef.current[index]) * ease;
        const focus = focusRef.current[index];

        const x = orbitX + (focusX - orbitX) * focus;
        const y = orbitY + (focusY - orbitY) * focus;
        const scale = orbitScale + (focusScale - orbitScale) * focus;

        item.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${scale})`;
        // Lets the phone move drinks smoothly, but keeps the chosen one sharp
        const hint = isSelected ? "auto" : "transform";
        if (item.style.willChange !== hint) item.style.willChange = hint;
        item.style.zIndex = Math.round(
          (depth + 1) * 100 + focus * 1000 + (isSelected ? 2000 : 0)
        );
      });

      frameId = requestAnimationFrame(animate);
    };

    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, []);

  // Keep the popup's drink name on one line by shrinking it if needed
  useLayoutEffect(() => {
    if (selectedIndex === null) return;
    let cancelled = false;

    const fitName = () => {
      const heading = nameRef.current;
      if (cancelled || !heading) return;

      heading.style.fontSize = ""; // start from the size set in CSS
      const available = heading.clientWidth;
      const needed = heading.firstElementChild.offsetWidth;

      if (needed > available) {
        const size = parseFloat(getComputedStyle(heading).fontSize);
        heading.style.fontSize = `${size * (available / needed) * 0.96}px`;
      }
    };

    fitName();
    // Measure again once the drink name font has loaded
    document.fonts.load(NAME_FONT).then(fitName, fitName);
    window.addEventListener("resize", fitName);
    return () => {
      cancelled = true;
      window.removeEventListener("resize", fitName);
    };
  }, [selectedIndex]);

  // Ease a floating drink back to upright, so it doesn't jump
  const settleDrink = (index) => {
    const image = itemRefs.current[index].firstElementChild;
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
    if (previous !== null && previous !== index) settleDrink(previous);

    // Find the shortest way round to bring this drink to the front
    const current = rotationRef.current;
    const difference =
      ((((-index * STEP - current) % 360) + 540) % 360) - 180;

    targetRef.current = current + difference;
    velocityRef.current = 0;
    selectedRef.current = index;
    setSelectedIndex(index);
  };

  const closePopup = () => {
    if (selectedRef.current === null) return;

    settleDrink(selectedRef.current);
    targetRef.current = null;
    selectedRef.current = null;
    hoveredRef.current = false;
    setSelectedIndex(null);
  };

  // Close when clicking or tapping empty space, or pressing Escape
  useEffect(() => {
    if (selectedIndex === null) return;

    const handleClick = (event) => {
      if (!event.target.closest(".carousel__item, .carousel__panel")) {
        closePopup();
      }
    };

    const handleKey = (event) => {
      if (event.key === "Escape") closePopup();
    };

    document.addEventListener("click", handleClick);
    document.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("click", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [selectedIndex]);

  /* ---------- Swipe and drag ---------- */

  const startDrag = (event) => {
    ignoreClickRef.current = false;
    if (!event.isPrimary || event.button !== 0) return;
    if (event.target.closest(".carousel__panel")) return;

    dragRef.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastTime: event.timeStamp,
      speed: 0,
      active: false,
    };
  };

  const moveDrag = (event) => {
    // A real mouse movement after a drag turns hover pausing back on
    const lock = hoverLockRef.current;
    if (
      lock &&
      event.buttons === 0 &&
      Math.hypot(event.clientX - lock.x, event.clientY - lock.y) > 6
    ) {
      hoverLockRef.current = null;
    }

    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;

    // The mouse button was let go outside the carousel. Check the mouse only:
    // some phone browsers report no "buttons" while a finger is moving
    if (
      !drag.active &&
      event.pointerType === "mouse" &&
      event.buttons === 0
    ) {
      dragRef.current = null;
      return;
    }

    if (!drag.active) {
      const dx = Math.abs(event.clientX - drag.startX);
      const dy = Math.abs(event.clientY - drag.startY);
      // Only sideways movement is a swipe. Up and down still scrolls the page
      if (dx < DRAG_START || dx < dy) return;

      drag.active = true;
      // A finger is already tracked by the browser. Only a mouse needs this
      if (event.pointerType === "mouse") {
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      closePopup();
      targetRef.current = null;
      setIsDragging(true);
      // Carry straight on, so the first movement of a quick flick counts
    }

    // Turn the orbit so the front drink follows the finger
    const moved = event.clientX - drag.lastX;
    const turn =
      (moved / dragRadiusRef.current) * (180 / Math.PI) * DRAG_BOOST;
    const time = Math.max(event.timeStamp - drag.lastTime, 8);

    rotationRef.current += turn;
    drag.speed = drag.speed * 0.4 + ((turn * 1000) / time) * 0.6;
    drag.lastX = event.clientX;
    drag.lastTime = event.timeStamp;
  };

  const endDrag = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    dragRef.current = null;
    if (!drag.active) return; // it was a normal tap or click

    // No fling if the finger stopped before letting go
    const paused = event.timeStamp - drag.lastTime > 100;
    velocityRef.current = paused
      ? 0
      : Math.max(-MAX_FLING, Math.min(MAX_FLING, drag.speed));

    ignoreClickRef.current = true;
    hoveredRef.current = false;
    if (event.pointerType === "mouse") {
      hoverLockRef.current = { x: event.clientX, y: event.clientY };
    }
    setIsDragging(false);
  };

  // Stops a swipe from also selecting a drink or closing the popup
  const blockClickAfterDrag = (event) => {
    if (ignoreClickRef.current && event.detail !== 0) {
      event.preventDefault();
      event.stopPropagation();
    }
    ignoreClickRef.current = false;
  };

  // Only a real mouse pauses the spin, not a finger on a phone
  const handlePointer = (event, isHovering) => {
    if (event.pointerType === "mouse") hoveredRef.current = isHovering;
  };

  const selected = selectedIndex === null ? null : drinks[selectedIndex];

  return (
    <section
      className={`carousel ${selected ? "has-selection" : ""} ${
        isDragging ? "is-dragging" : ""
      }`}
    >
      <div className="carousel__header">
        <img className="carousel__logo" src={LOGO} alt="One More Cup" />
      </div>

      <h1 className="carousel__title" ref={titleRef}>
        <span>CHOOSE YOUR CUP</span>
      </h1>

      <div
        className="carousel__stage"
        ref={stageRef}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={blockClickAfterDrag}
      >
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
            aria-label={drink.name.toLowerCase()}
            aria-pressed={index === selectedIndex}
          >
            <img src={drink.image} alt="" draggable="false" />
          </button>
        ))}

        {selected && (
          <div key={selected.id} className="carousel__panel" aria-live="polite">
            <h2 className="carousel__name" ref={nameRef}>
              <span>{selected.name.toLowerCase()}</span>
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