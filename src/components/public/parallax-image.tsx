'use client'
import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'

/** Parallax halus untuk gambar hero (dinonaktifkan bila pengguna memilih reduced motion). */
export function ParallaxLayer({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], ['0%', reduce ? '0%' : '18%'])
  const scale = useTransform(scrollYProgress, [0, 1], [1.05, reduce ? 1.05 : 1.15])
  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y, scale }} className="absolute inset-0">{children}</motion.div>
    </div>
  )
}
