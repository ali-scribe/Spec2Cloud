/*
 * Animated Number adapted from Motion Primitives by ibelick
 * Licence: MIT
 * Source: https://motion-primitives.com
 * Found via Kesai (https://kesai.dev/c/motion-primitives/animated-number).
 * Keep this notice when you reuse the code.
 */
import { motion, type SpringOptions, useSpring, useTransform } from "motion/react";
import { useEffect } from "react";

export interface AnimatedNumberProps {
  value: number;
  className?: string;
  springOptions?: SpringOptions;
  format?: (val: number) => string;
}

const DEFAULT_SPRING: SpringOptions = {
  stiffness: 220,
  damping: 30,
  mass: 0.7,
};

export function AnimatedNumber({
  value,
  className = "",
  springOptions = DEFAULT_SPRING,
  format = (v) => Math.round(v).toLocaleString("en-US"),
}: AnimatedNumberProps) {
  const spring = useSpring(value, springOptions);
  const display = useTransform(spring, (current) => format(current));

  useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  return <motion.span className={`tabular-nums ${className}`}>{display}</motion.span>;
}
