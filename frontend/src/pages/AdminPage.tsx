import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/endpoints";
import { Badge, EmptyState, ErrorBox, Spinner } from "../components/ui";

const ZONES = ["Asia/Bishkek", "Asia/Almaty", "Asia/Tashkent", "Europe/Moscow", "Europe/Berlin", "UTC"];

export function AdminPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-cinemas"], queryFn: api.adminCinemas });
  const [f, setF] = useState({ name: "", city: "", address: "", timezone: "Asia/Bishkek" });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-cinemas"] });
  const create = useMutation({ mutationFn: () => api.createCinema(f), onSuccess: () => { refresh(); setF({ ...f, name: "", address: "" }); } });
  const toggle = useMutation({ mutationFn: (v: { id: string; isActive: boolean }) => api.setCinemaActive(v.id, v.isActive), onSuccess: refresh });
  const submit = (e: FormEvent) => { e.preventDefault(); create.mutate(); };

  return (
    <div className="container">
      <h1>Кинотеатры</h1>
      <form className="card form-grid" onSubmit={submit}>
        <h2>Новый кинотеатр</h2>
        <label className="field-block">Название<input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="field-block">Город<input required value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></label>
        <label className="field-block">Адрес<input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></label>
        <label className="field-block">Часовой пояс
          <select value={f.timezone} onChange={(e) => setF({ ...f, timezone: e.target.value })}>{ZONES.map((z) => <option key={z}>{z}</option>)}</select></label>
        <div className="form-grid__actions"><button className="btn btn--primary" disabled={create.isPending}>Добавить</button></div>
        {create.isError && <div className="form-grid__full"><ErrorBox error={create.error} /></div>}
      </form>

      <h2 className="section-title">Все кинотеатры</h2>
      {toggle.isError && <ErrorBox error={toggle.error} />}
      {q.isPending ? <Spinner /> : q.isError ? <ErrorBox error={q.error} onRetry={() => q.refetch()} /> : q.data.length === 0 ? <EmptyState title="Кинотеатров нет" /> : (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>Название</th><th>Город</th><th>Часовой пояс</th><th>Статус</th><th /></tr></thead>
            <tbody>{q.data.map((c) => (
              <tr key={c.id}>
                <td>{c.name}<br /><small className="muted">{c.address}</small></td><td>{c.city}</td><td>{c.timezone}</td>
                <td>{c.isActive ? <Badge tone="ok">активен</Badge> : <Badge>отключён</Badge>}</td>
                <td className="right"><button className="btn btn--ghost btn--sm" disabled={toggle.isPending} onClick={() => toggle.mutate({ id: c.id, isActive: !c.isActive })}>{c.isActive ? "Отключить" : "Включить"}</button></td>
              </tr>))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small">Кинотеатры не удаляются: отключённый скрывается из каталога, а история броней сохраняется.</p>
    </div>
  );
}
