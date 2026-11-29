interface UserCardProps {
  fullName: string | null | undefined;
  username: string | null | undefined;
  email: string | null | undefined;
  role: string;
}

/** Avatar del encabezado con una tarjeta de datos del usuario al pasar el mouse o enfocar. */
export const UserCard = ({ fullName, username, email, role }: UserCardProps) => {
  const initial = fullName?.charAt(0).toUpperCase() || 'U';
  return (
    <div className="relative group">
      <button
        type="button"
        aria-label="Datos de la cuenta"
        className="w-9 h-9 lg:w-10 lg:h-10 rounded-full bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center text-primary-700 dark:text-primary-400 font-black shadow-inner cursor-pointer hover:ring-2 hover:ring-primary-500 transition-all duration-300"
      >
        {initial}
      </button>

      <div className="absolute top-full right-0 mt-3 w-64 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 invisible group-hover:visible group-focus-within:visible opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all duration-300 z-[100]">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="w-12 h-12 rounded-xl bg-primary-600 flex items-center justify-center text-white font-black text-xl">{initial}</div>
            <div className="min-w-0">
              <p className="font-black text-slate-800 dark:text-white truncate">{fullName}</p>
              <p className="text-[10px] text-primary-600 dark:text-primary-400 font-bold uppercase tracking-widest">{role}</p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-col">
              <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Correo Electrónico</span>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">{email}</span>
            </div>

            {username && (
              <div className="flex flex-col">
                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">ID de Usuario</span>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">@{username}</span>
              </div>
            )}

            <div className="pt-2 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
              <span className="text-[10px] font-bold text-slate-500 uppercase">Cuenta Activa</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
