import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { gsap } from "gsap";
import "./MagicBento.css";

const DEFAULT_PARTICLE_COUNT = 10;
const DEFAULT_SPOTLIGHT_RADIUS = 280;
const DEFAULT_GLOW_COLOR = "56, 189, 248";
const MOBILE_BREAKPOINT = 768;

const introCards = [
  {
    title: "Theo dõi pull",
    description: "Đếm limited, standard và trang bị trong một màn hình gọn.",
    label: "Counters",
  },
  {
    title: "OBS overlay",
    description: "Trang /obs/:game trong suốt, responsive và cập nhật tự động.",
    label: "Stream",
  },
  {
    title: "Win rate",
    description: "Tỷ lệ, tổng pull và thống kê luôn tính lại khi bạn tăng giảm.",
    label: "Stats",
  },
  {
    title: "Nhiều pool",
    description: "Tách dữ liệu theo streamer và pool để quản lý từng phiên.",
    label: "Scope",
  },
  {
    title: "Nhanh gọn",
    description: "Đăng nhập, chọn nhân vật, bấm counter và đưa vào stream.",
    label: "Flow",
  },
  {
    title: "An toàn hơn",
    description: "Dữ liệu từ API được lọc trước khi hiển thị trên overlay.",
    label: "Clean",
  },
];

function useMobileDetection() {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= MOBILE_BREAKPOINT);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  return isMobile;
}

function createParticleElement(x, y, color) {
  const el = document.createElement("span");
  el.className = "magic-bento__particle";
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.setProperty("--magic-glow-rgb", color);
  return el;
}

function ParticleCard({
  card,
  disableAnimations,
  particleCount,
  glowColor,
  enableStars,
  enableTilt,
  enableMagnetism,
  clickEffect,
}) {
  const cardRef = useRef(null);
  const particlesRef = useRef([]);
  const timeoutsRef = useRef([]);

  const clearParticles = useCallback(() => {
    timeoutsRef.current.forEach(clearTimeout);
    timeoutsRef.current = [];
    particlesRef.current.forEach((particle) => {
      gsap.to(particle, {
        opacity: 0,
        scale: 0,
        duration: 0.2,
        ease: "power2.out",
        onComplete: () => particle.remove(),
      });
    });
    particlesRef.current = [];
  }, []);

  useEffect(() => () => clearParticles(), [clearParticles]);

  const addParticles = useCallback(() => {
    const element = cardRef.current;
    if (!element || !enableStars || disableAnimations) return;

    const { width, height } = element.getBoundingClientRect();
    for (let i = 0; i < particleCount; i += 1) {
      const timeoutId = window.setTimeout(() => {
        if (!cardRef.current) return;
        const particle = createParticleElement(Math.random() * width, Math.random() * height, glowColor);
        cardRef.current.appendChild(particle);
        particlesRef.current.push(particle);
        gsap.fromTo(particle, { opacity: 0, scale: 0 }, { opacity: 1, scale: 1, duration: 0.22 });
        gsap.to(particle, {
          x: (Math.random() - 0.5) * 72,
          y: (Math.random() - 0.5) * 72,
          opacity: 0.35,
          duration: 1.6 + Math.random(),
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
      }, i * 80);
      timeoutsRef.current.push(timeoutId);
    }
  }, [disableAnimations, enableStars, glowColor, particleCount]);

  const handleMouseEnter = () => {
    if (disableAnimations) return;
    addParticles();
  };

  const handleMouseMove = (event) => {
    const element = cardRef.current;
    if (!element || disableAnimations) return;

    const rect = element.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    element.style.setProperty("--magic-glow-x", `${(x / rect.width) * 100}%`);
    element.style.setProperty("--magic-glow-y", `${(y / rect.height) * 100}%`);
    element.style.setProperty("--magic-glow-intensity", "1");

    if (enableTilt) {
      gsap.to(element, {
        rotateX: ((y - centerY) / centerY) * -7,
        rotateY: ((x - centerX) / centerX) * 7,
        duration: 0.14,
        ease: "power2.out",
        transformPerspective: 900,
      });
    }

    if (enableMagnetism) {
      gsap.to(element, {
        x: (x - centerX) * 0.035,
        y: (y - centerY) * 0.035,
        duration: 0.22,
        ease: "power2.out",
      });
    }
  };

  const handleMouseLeave = () => {
    const element = cardRef.current;
    if (!element) return;
    element.style.setProperty("--magic-glow-intensity", "0");
    clearParticles();
    if (disableAnimations) return;
    gsap.to(element, { rotateX: 0, rotateY: 0, x: 0, y: 0, duration: 0.24, ease: "power2.out" });
  };

  const handleClick = (event) => {
    const element = cardRef.current;
    if (!element || !clickEffect || disableAnimations) return;

    const rect = element.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const ripple = document.createElement("span");
    const size = Math.max(rect.width, rect.height) * 1.7;
    ripple.className = "magic-bento__ripple";
    ripple.style.left = `${x - size / 2}px`;
    ripple.style.top = `${y - size / 2}px`;
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.setProperty("--magic-glow-rgb", glowColor);
    element.appendChild(ripple);
    gsap.fromTo(ripple, { opacity: 0.55, scale: 0 }, {
      opacity: 0,
      scale: 1,
      duration: 0.65,
      ease: "power2.out",
      onComplete: () => ripple.remove(),
    });
  };

  return (
    <article
      ref={cardRef}
      className="magic-bento__card"
      style={{ "--magic-glow-rgb": glowColor }}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
    >
      <div className="magic-bento__label">{card.label}</div>
      <div className="magic-bento__content">
        <h2>{card.title}</h2>
        <p>{card.description}</p>
      </div>
    </article>
  );
}

export default function MagicBento({
  disableAnimations = false,
  enableStars = true,
  enableSpotlight = true,
  enableTilt = true,
  enableMagnetism = true,
  clickEffect = true,
  particleCount = DEFAULT_PARTICLE_COUNT,
  spotlightRadius = DEFAULT_SPOTLIGHT_RADIUS,
  glowColor = DEFAULT_GLOW_COLOR,
}) {
  const gridRef = useRef(null);
  const isMobile = useMobileDetection();
  const shouldDisableAnimations = disableAnimations || isMobile;
  const cards = useMemo(() => introCards, []);

  const handleGridMouseMove = (event) => {
    if (shouldDisableAnimations || !enableSpotlight || !gridRef.current) return;
    gridRef.current.style.setProperty("--magic-spotlight-x", `${event.clientX}px`);
    gridRef.current.style.setProperty("--magic-spotlight-y", `${event.clientY}px`);
    gridRef.current.style.setProperty("--magic-spotlight-radius", `${spotlightRadius}px`);
    gridRef.current.style.setProperty("--magic-spotlight-opacity", "1");
  };

  const handleGridMouseLeave = () => {
    gridRef.current?.style.setProperty("--magic-spotlight-opacity", "0");
  };

  return (
    <section
      ref={gridRef}
      className="magic-bento"
      style={{ "--magic-glow-rgb": glowColor }}
      onMouseMove={handleGridMouseMove}
      onMouseLeave={handleGridMouseLeave}
      aria-label="Website overview"
    >
      <div className="magic-bento__intro">
        <h2>Character Counter cho streamer</h2>
        <p>Quản lý pull, thống kê và OBS overlay trong một công cụ nhẹ, nhanh, dễ dùng.</p>
      </div>
      <div className="magic-bento__grid">
        {cards.map((card) => (
          <ParticleCard
            key={card.title}
            card={card}
            disableAnimations={shouldDisableAnimations}
            particleCount={particleCount}
            glowColor={glowColor}
            enableStars={enableStars}
            enableTilt={enableTilt}
            enableMagnetism={enableMagnetism}
            clickEffect={clickEffect}
          />
        ))}
      </div>
    </section>
  );
}
