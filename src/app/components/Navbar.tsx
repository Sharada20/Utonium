import { useTheme } from 'next-themes';
import { Palette, User, Sun, Moon, Settings, LogOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { supabase } from '../services/supabase';

export function Navbar({ userName }: { userName: string }) {
  const { theme, setTheme } = useTheme();
  
  const [accent, setAccent] = useState(() => {
    return localStorage.getItem('utonium-accent') || 'blossom';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-accent', accent);
    localStorage.setItem('utonium-accent', accent);
  }, [accent]);

  return (
    <nav className="sticky top-0 z-50 flex items-center justify-between border-b border-white/20 bg-white/70 px-6 py-4 backdrop-blur-md shadow-sm dark:bg-[#030213]/70 dark:border-white/10 transition-colors">
      <a href="/" className="flex items-center gap-2 outline-none rounded-lg focus-visible:ring-2 focus-visible:ring-sky-500 transition-transform hover:scale-[1.02]">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm">
          <span className="text-lg font-bold tracking-tight">U</span>
        </div>
        <span className="text-xl font-bold tracking-widest text-[var(--foreground)] uppercase">
          Utonium
        </span>
      </a>

      <div className="flex items-center gap-4">
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-800 dark:bg-[#0f172a] dark:text-slate-200 dark:hover:bg-slate-900 focus:outline-none">
              <Palette size={16} className="text-[var(--primary)]" />
              <span>Theme</span>
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <div className={theme === 'dark' ? 'dark' : ''}>
              <DropdownMenu.Content className="z-50 min-w-[200px] overflow-hidden rounded-[20px] border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-[#0f172a]" sideOffset={8}>
              <DropdownMenu.Group>
                <DropdownMenu.Item
                  className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 outline-none transition hover:bg-slate-100 focus:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus:bg-slate-800"
                  onClick={() => setTheme('light')}
                >
                  <Sun size={16} /> Light Mode
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 outline-none transition hover:bg-slate-100 focus:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus:bg-slate-800"
                  onClick={() => setTheme('dark')}
                >
                  <Moon size={16} /> Dark Mode
                </DropdownMenu.Item>
                
                <DropdownMenu.Separator className="my-1 h-px bg-slate-200 dark:bg-slate-800" />
                
                <DropdownMenu.Item
                  className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 outline-none transition hover:bg-slate-100 focus:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus:bg-slate-800"
                  onClick={() => setAccent('blossom')}
                >
                  <div className="h-4 w-4 rounded-full bg-rose-500 shadow-sm shadow-rose-200 dark:shadow-none"></div>
                  Blossom (Pink)
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 outline-none transition hover:bg-slate-100 focus:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus:bg-slate-800"
                  onClick={() => setAccent('bubbles')}
                >
                  <div className="h-4 w-4 rounded-full bg-blue-500 shadow-sm shadow-blue-200 dark:shadow-none"></div>
                  Bubbles (Blue)
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 outline-none transition hover:bg-slate-100 focus:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus:bg-slate-800"
                  onClick={() => setAccent('buttercup')}
                >
                  <div className="h-4 w-4 rounded-full bg-green-500 shadow-sm shadow-green-200 dark:shadow-none"></div>
                  Buttercup (Green)
                </DropdownMenu.Item>
              </DropdownMenu.Group>
            </DropdownMenu.Content>
            </div>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button className="flex items-center gap-2 rounded-full border border-[var(--primary)]/20 bg-[var(--primary)]/5 pl-3 pr-4 py-1.5 backdrop-blur-md hover:bg-[var(--primary)]/10 transition focus:outline-none">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm">
                <User size={14} />
              </div>
              <span className="text-sm font-semibold text-[var(--foreground)]">{userName || 'Guest'}</span>
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <div className={theme === 'dark' ? 'dark' : ''}>
              <DropdownMenu.Content className="z-50 min-w-[200px] overflow-hidden rounded-[20px] border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-[#0f172a]" sideOffset={8} align="end">
                <DropdownMenu.Group>
                  <DropdownMenu.Item className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 outline-none transition hover:bg-slate-100 focus:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus:bg-slate-800" disabled>
                    <Settings size={16} /> Account Settings
                  </DropdownMenu.Item>
                  <DropdownMenu.Separator className="my-1 h-px bg-slate-200 dark:bg-slate-800" />
                  <DropdownMenu.Item
                    className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-rose-600 outline-none transition hover:bg-rose-50 focus:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30 dark:focus:bg-rose-950/30"
                    onClick={() => supabase.auth.signOut()}
                  >
                    <LogOut size={16} /> Sign Out
                  </DropdownMenu.Item>
                </DropdownMenu.Group>
              </DropdownMenu.Content>
            </div>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </nav>
  );
}
