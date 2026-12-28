import { ExternalLink, ShoppingBag, Flower2, Layers, Package, Wrench } from 'lucide-react'

const categories = [
  {
    title: 'Plants',
    icon: Flower2,
    iconStyle: 'bg-sage text-forest',
    items: [
      { name: 'Indoor Plants', url: 'https://nurserylive.com/collections/indoor-plants' },
      { name: 'All Plants', url: 'https://nurserylive.com/collections/plants' },
    ],
  },
  {
    title: 'Soil & Fertilizers',
    icon: Layers,
    iconStyle: 'bg-gold-soft text-[#7d5526]',
    items: [
      { name: 'Soil & Fertilizers', url: 'https://nurserylive.com/collections/soil-and-fertilizers' },
      { name: 'Potting Soil', url: 'https://nurserylive.com/collections/potting-soil' },
    ],
  },
  {
    title: 'Pots & Grow Bags',
    icon: Package,
    iconStyle: 'bg-terracotta-soft text-terracotta',
    items: [
      { name: 'Planters & Pots', url: 'https://nurserylive.com/collections/planters' },
      { name: 'Grow Bags', url: 'https://nurserylive.com/collections/planters-type-grow-bags' },
    ],
  },
  {
    title: 'Tools & Accessories',
    icon: Wrench,
    iconStyle: 'bg-sage text-leaf',
    items: [
      { name: 'Gardening Tools', url: 'https://nurserylive.com/collections/gardening-tools' },
      { name: 'All Products', url: 'https://nurserylive.com/collections/all-products' },
    ],
  },
]

export default function OnlineShop() {
  return (
    <div className="garden-card rounded-[20px] p-5 sm:p-7 w-full">
      <div className="flex items-start gap-3 mb-5">
        <div className="w-11 h-11 rounded-[14px] bg-gold-soft text-[#7d5526] flex items-center justify-center shrink-0">
          <ShoppingBag className="w-5 h-5" />
        </div>
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-normal text-forest leading-tight">
            Shop for Your Garden
          </h2>
          <p className="text-sm text-moss mt-0.5">
            Tap a category to browse plants, soil, fertilizers, and pots on Nurserylive.
          </p>
        </div>
      </div>

      <div className="space-y-5">
        {categories.map((cat) => {
          const Icon = cat.icon
          return (
            <div key={cat.title}>
              <div className="flex items-center gap-2 mb-2.5">
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${cat.iconStyle}`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <h3 className="text-sm font-bold text-bark">{cat.title}</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {cat.items.map((item) => (
                  <a
                    key={item.url}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[48px] flex items-center justify-between gap-2 text-sm font-semibold bg-linen/70 text-forest border border-border-soft px-4 py-3 rounded-2xl hover:bg-sage hover:border-sage-strong active:scale-[0.99] transition"
                  >
                    <span>{item.name}</span>
                    <ExternalLink className="w-4 h-4 shrink-0 text-leaf" />
                  </a>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
