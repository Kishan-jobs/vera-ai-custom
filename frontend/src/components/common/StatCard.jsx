import { motion } from 'framer-motion';
import { Card, CardContent } from '../ui/card.jsx';

export function StatCard({ title, value, subtitle, icon: Icon, badge }) {
  return (
    <motion.div whileHover={{ y: -2 }} transition={{ duration: 0.15 }}>
      <Card className="relative overflow-hidden">
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-muted-foreground">{title}</p>
              <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums">{value}</p>
            </div>
            {Icon && (
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-4 w-4" />
              </div>
            )}
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">{subtitle}</span>
            {badge}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
