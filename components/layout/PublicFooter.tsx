'use client'

export default function PublicFooter() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="bg-white border-t border-gray-200 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Copyright */}
          <div className="text-center md:text-left">
            <p className="text-sm text-gray-600">
              © {currentYear} Pharmacy Inventory System. All rights reserved.
            </p>
            <p className="text-xs text-gray-500 mt-1">
              Developed for Sierra Leone Pharmacies
            </p>
          </div>

          {/* Links */}
          <div className="flex items-center gap-6 text-sm text-gray-600">
            <a href="#" className="hover:text-teal-600 transition-colors">
              Privacy Policy
            </a>
            <a href="#" className="hover:text-teal-600 transition-colors">
              Terms of Service
            </a>
            <a href="#" className="hover:text-teal-600 transition-colors">
              Support
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}

