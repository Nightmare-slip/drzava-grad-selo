import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import {
  Crown, Copy, DoorOpen, Gamepad2, LogOut, Play,
  Trophy, Users, Check, X, Clock3
} from "lucide-react";
import "./style.css";

const url = import.meta.env.VITE_SUPABASE_URL;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = url && anon ? createClient(url, anon) : null;

const CATS = ["Država", "Grad", "Selo", "Rijeka", "Biljka", "Ime", "Predmet"];
const LETTERS = [..."ABCDEFGHIJKLMNOPRSTUVZČĆĐŠŽ"];
const emptyAnswers = Object.fromEntries(CATS.map(c => [c, ""]));
const code4 = () => String(Math.floor(1000 + Math.random() * 9000));
const errText = e => e?.message || "Došlo je do greške.";

function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [screen, setScreen] = useState("login");
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [room, setRoom] = useState(null);
  const [players, setPlayers] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [votes, setVotes] = useState([]);
  const [draft, setDraft] = useState(emptyAnswers);
  const [timeLeft, setTimeLeft] = useState(120);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [voted, setVoted] = useState({});
  const advancingRef = useRef(false);
  const [showPin, setShowPin] = useState(false);

  const me = profile?.id;
  const myReady = players.some(p => p.player_id === me && p.ready);
  const playerName = profile?.name || profile?.player_name || name.trim();
  const isAdmin = !!room && room.admin_id === me;
  const currentCategory = CATS[room?.category_index ?? 0];
  const myAnswers = useMemo(() => answers.filter(a => a.player_id === me), [answers, me]);

  const say = msg => {
    setNotice(msg);
    window.setTimeout(() => setNotice(""), 6000);
  };

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  async function ensureAuth() {
    let { data: { session: s } } = await supabase.auth.getSession();
    if (!s) {
      const { data, error } = await supabase.auth.signInAnonymously();
      if (error) throw error;
      s = data.session;
    }
    setSession(s);
    return s.user.id;
  }

  function normalizeProfile(data, fallbackName) {
    const p = Array.isArray(data) ? data[0] : data;
    if (!p) throw new Error("Profil nije pravilno vraćen iz baze.");
    return { ...p, name: p.name || p.player_name || fallbackName };
  }

  async function register() {
    if (!name.trim() || !/^\d{4}$/.test(pin)) return say("Unesi ime i PIN od tačno 4 cifre.");
    setBusy(true);
    try {
      await ensureAuth();
      const { data, error } = await supabase.rpc("register_player", {
        p_name: name.trim(), p_pin: pin
      });
      if (error) throw error;
      const p = normalizeProfile(data, name.trim());
      setProfile(p);
      localStorage.setItem("dgs_profile", JSON.stringify({ name: name.trim() }));
      setScreen("home");
      say("Profil je napravljen!");
    } catch (e) {
      say(errText(e));
    } finally {
      setBusy(false);
    }
  }

  async function login() {
