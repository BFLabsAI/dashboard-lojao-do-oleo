import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import {
  Users,
  Send,
  AlertTriangle,
  CheckCircle,
  Calendar,
  Smartphone,
  Filter,
  RefreshCw
} from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import './App.css';

// Configuração do Supabase
const supabaseUrl = 'https://iixeygzkgfwetchjvpvo.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlpeGV5Z3prZ2Z3ZXRjaGp2cHZvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTU2MDc5NjMsImV4cCI6MjA3MTE4Mzk2M30.gWKk7Q1L_9Ci4j1AF05Di_ST6ZMF2F5l6zvoyKh_VMc';
const supabase = createClient(supabaseUrl, supabaseKey);

const COLORS = {
  primary: '#3b82f6',
  success: '#22c55e',
  error: '#ef4444',
  warning: '#f59e0b',
  slate: '#64748b'
};

const StatCard = ({ title, value, subtext, icon: Icon, color, bgColor, loading = false }) => {
  if (loading) {
    return (
      <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 animate-pulse">
        <div className="h-4 bg-slate-200 rounded w-1/2 mb-4"></div>
        <div className="h-8 bg-slate-200 rounded w-1/3 mb-2"></div>
        <div className="h-3 bg-slate-200 rounded w-full"></div>
      </div>
    );
  }

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 flex items-start justify-between">
      <div>
        <p className="text-sm font-medium text-slate-500 mb-1">{title}</p>
        <h3 className="text-3xl font-bold text-slate-800">{value.toLocaleString()}</h3>
        {subtext && <p className={`text-xs mt-2 ${color === COLORS.error ? 'text-red-600' : 'text-slate-400'}`}>{subtext}</p>}
      </div>
      <div className={`p-3 rounded-lg ${bgColor}`}>
        <Icon size={24} color={color} />
      </div>
    </div>
  );
};

const App = () => {
  const [data, setData] = useState({
    totalContatos: 0,
    enviados: 0,
    erros: 0,
    pendentes: 0,
    dadosDiarios: [],
    pageData: [],
    loading: true,
    error: null
  });

  const [pagination, setPagination] = useState({
    currentPage: 1,
    pageSize: 10,
    totalCount: 0,
    totalPages: 0
  });

  // Função para buscar dados paginados
  const fetchPageData = useCallback(async (page = 1) => {
    try {
      const from = (page - 1) * pagination.pageSize;
      const to = from + pagination.pageSize - 1;

      const { data: pageData, error: pageError, count } = await supabase
        .from('disparos_lojao_do_oleo')
        .select('nome, telefone, st_envio, dt_envio, id', { count: 'exact' })
        .order('dt_envio', { ascending: true, nullsFirst: false })
        .range(from, to);

      if (pageError) throw pageError;

      const formattedData = pageData?.map(item => ({
        id: item.id,
        nome: item.nome || 'N/A',
        tel: item.telefone || 'N/A',
        status: item.st_envio === 'Enviado' ? 'Sucesso' :
               item.st_envio === 'Erro no Envio' ? 'Erro' :
               item.st_envio || 'Pendente',
        data: item.dt_envio ?
          new Date(item.dt_envio).toLocaleString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          }) :
          '-'
      })) || [];

      setPagination(prev => ({
        ...prev,
        currentPage: page,
        totalCount: count || 0,
        totalPages: Math.ceil((count || 0) / prev.pageSize)
      }));

      
      return formattedData;
    } catch (error) {
      console.error('Erro ao buscar dados paginados:', error);
      throw error;
    }
  }, [pagination.pageSize]);

  // Função para mudar de página
  const changePage = useCallback(async (newPage) => {
    if (newPage < 1 || newPage > pagination.totalPages) return;

    setData(prev => ({ ...prev, loading: true }));

    try {
      const pageData = await fetchPageData(newPage);
      setData(prev => ({ ...prev, pageData, loading: false }));
    } catch (error) {
      setData(prev => ({ ...prev, loading: false, error: 'Erro ao carregar página' }));
    }
  }, [fetchPageData, pagination.totalPages]);

  // Efeito inicial para carregar dados
  useEffect(() => {
    const fetchData = async () => {
      try {
        // Buscar totais usando count para performance
        const { count: totalCount, error: totalError } = await supabase
          .from('disparos_lojao_do_oleo')
          .select('*', { count: 'exact', head: true });

        if (totalError) throw totalError;

  
        // Buscar estatísticas de envio usando COUNT para obter totais corretos
        // Evitar limite de 1000 registros usando count em vez de trazer dados
        const { count: enviadosCount, error: enviadosError } = await supabase
          .from('disparos_lojao_do_oleo')
          .select('*', { count: 'exact', head: true })
          .eq('st_envio', 'Enviado');

        const { count: errosCount, error: errosError } = await supabase
          .from('disparos_lojao_do_oleo')
          .select('*', { count: 'exact', head: true })
          .eq('st_envio', 'Erro no Envio');

        const { count: pendentesCount, error: pendentesError } = await supabase
          .from('disparos_lojao_do_oleo')
          .select('*', { count: 'exact', head: true })
          .is('st_envio', null);

        if (enviadosError || errosError || pendentesError) {
          throw new Error('Erro ao buscar estatísticas');
        }

        const enviadosTotal = enviadosCount || 0;
        const errosTotal = errosCount || 0;
        const pendentesTotal = pendentesCount || 0;
        const realizadosTotal = enviadosTotal + errosTotal;

  
        // Buscar dados diários em lotes para garantir que pegue TODOS os registros
        let allDailyData = [];
        let dailyOffset = 0;
        const dailyBatchSize = 1000;
        let hasMoreDailyData = true;

        while (hasMoreDailyData) {
          const { data: batchDailyData, error: dailyBatchError } = await supabase
            .from('disparos_lojao_do_oleo')
            .select('st_envio, dt_envio')
            .not('dt_envio', 'is', null)
            .order('dt_envio', { ascending: true })
            .range(dailyOffset, dailyOffset + dailyBatchSize - 1);

          if (dailyBatchError) throw dailyBatchError;

          if (batchDailyData && batchDailyData.length > 0) {
            allDailyData = [...allDailyData, ...batchDailyData];
            dailyOffset += dailyBatchSize;

            // Se retornou menos que o batch size, chegamos ao fim
            if (batchDailyData.length < dailyBatchSize) {
              hasMoreDailyData = false;
            }
          } else {
            hasMoreDailyData = false;
          }
        }

        
        // Buscar primeira página de dados
        const pageData = await fetchPageData(1);

        // Usar os totais corretos do COUNT em vez do length dos arrays
        const totalContatos = totalCount || 0;
        const stats = {
          enviados: enviadosTotal,
          erros: errosTotal,
          pendentes: pendentesTotal
        };

        // Processar dados diários - usar allDailyData com todos os registros
        const dailyStats = allDailyData?.reduce((acc, item) => {
          const date = new Date(item.dt_envio).toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit'
          });

          if (!acc[date]) {
            acc[date] = { nome: date, sucesso: 0, erro: 0 };
          }

          if (item.st_envio === 'Enviado') {
            acc[date].sucesso++;
          } else if (item.st_envio === 'Erro no Envio') {
            acc[date].erro++;
          }

          return acc;
        }, {});

        const dadosDiarios = Object.values(dailyStats).sort((a, b) =>
          new Date(a.nome.split('/').reverse().join('-')) -
          new Date(b.nome.split('/').reverse().join('-'))
        );

        setData({
          totalContatos,
          enviados: stats.enviados,
          erros: stats.erros,
          pendentes: stats.pendentes,
          dadosDiarios,
          pageData,
          loading: false,
          error: null
        });

      } catch (error) {
        console.error('Erro ao buscar dados:', error);
        setData(prev => ({
          ...prev,
          loading: false,
          error: 'Erro ao carregar dados do Supabase'
        }));
      }
    };

    fetchData();
  }, [fetchPageData]);

  const totalProcessados = data.enviados + data.erros;

  // Dados para o Gráfico de Pizza
  const pieData = [
    { name: 'Enviados com Sucesso', value: data.enviados, color: COLORS.success },
    { name: 'Falhas no Envio', value: data.erros, color: COLORS.error },
    { name: 'Pendentes/Não Enviados', value: data.pendentes, color: COLORS.slate },
  ];

  if (data.error) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 font-sans flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-600 text-xl font-bold mb-4">
            ⚠️ Erro ao Carregar Dados
          </div>
          <p className="text-slate-600 mb-4">{data.error}</p>
          <button
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
            onClick={() => window.location.reload()}
          >
            Tentar Novamente
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-6 font-sans">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Send className="text-blue-600" />
            Black Friday Lojão do Óleo
          </h1>
          <p className="text-slate-500 mt-1">
            Dados atualizados em tempo real do Supabase
          </p>
        </div>
        <div className="flex gap-2 mt-4 md:mt-0">
          <button className="bg-white border border-slate-200 text-slate-600 px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-slate-50">
            <RefreshCw size={16} />
            Atualizar
          </button>
          <button className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 flex items-center gap-2">
            <Filter size={16} />
            Exportar Relatório
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard
          title="Total da Base"
          value={data.totalContatos}
          subtext="Contatos carregados"
          icon={Users}
          color={COLORS.primary}
          bgColor="bg-blue-50"
          loading={data.loading}
        />
        <StatCard
          title="Disparos Realizados"
          value={totalProcessados}
          subtext={data.totalContatos > 0 ? `${((totalProcessados/data.totalContatos)*100).toFixed(1)}% da base processada` : "0% processado"}
          icon={Smartphone}
          color={COLORS.warning}
          bgColor="bg-orange-50"
          loading={data.loading}
        />
        <StatCard
          title="Enviados com Sucesso"
          value={data.enviados}
          subtext={totalProcessados > 0 ? `${((data.enviados/totalProcessados)*100).toFixed(1)}% de taxa de entrega` : "0% de entrega"}
          icon={CheckCircle}
          color={COLORS.success}
          bgColor="bg-green-50"
          loading={data.loading}
        />
        <StatCard
          title="Falhas no Envio"
          value={data.erros}
          subtext={totalProcessados > 0 ? `${((data.erros/totalProcessados)*100).toFixed(1)}% de taxa de falha` : "0% de falha"}
          icon={AlertTriangle}
          color={COLORS.error}
          bgColor="bg-red-50"
          loading={data.loading}
        />
      </div>

      {/* Gráficos */}
      {!data.loading && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">

          {/* Gráfico de Evolução Diária - NOVO */}
          <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-slate-100">
            <h3 className="text-lg font-bold text-slate-800 mb-6">Volume de Envios por Dia</h3>
            <div className="space-y-6">
              {data.dadosDiarios?.map((dia, index) => (
                <div key={index} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-gray-700">{dia.nome}</span>
                    <span className="text-xs text-gray-500">
                      Total: {(dia.sucesso + dia.erro).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex space-x-2">
                    <div className="flex items-center space-x-2">
                      <div className="w-20 text-xs font-semibold text-green-600">Sucesso:</div>
                      <div
                        className="bg-green-500 text-white text-sm px-3 py-2 rounded flex items-center justify-center font-medium"
                        style={{ width: `${Math.max((dia.sucesso / 1200) * 100, 5)}%`, minWidth: '60px' }}
                      >
                        {dia.sucesso.toLocaleString()}
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-20 text-xs font-semibold text-red-600">Erros:</div>
                      <div
                        className="bg-red-500 text-white text-sm px-3 py-2 rounded flex items-center justify-center font-medium"
                        style={{ width: `${Math.max((dia.erro / 1200) * 100, 5)}%`, minWidth: '60px' }}
                      >
                        {dia.erro.toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              <div className="pt-6 border-t">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-gray-700">Total Geral</span>
                  <span className="text-sm font-bold text-gray-900">
                    {data.dadosDiarios?.reduce((sum, d) => sum + d.sucesso + d.erro, 0).toLocaleString()}
                  </span>
                </div>
                <div className="mt-2 flex space-x-4 text-xs">
                  <span className="text-green-600">
                    Sucesso: {data.dadosDiarios?.reduce((sum, d) => sum + d.sucesso, 0).toLocaleString()}
                  </span>
                  <span className="text-red-600">
                    Erros: {data.dadosDiarios?.reduce((sum, d) => sum + d.erro, 0).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Gráfico de Pizza (Status da Base) */}
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
            <h3 className="text-lg font-bold text-slate-800 mb-6">Status da Base Total</h3>
            <div className="h-64 relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              {/* Texto central do Donut */}
              <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center">
                <span className="text-3xl font-bold text-slate-800">{data.totalContatos.toLocaleString()}</span>
                <p className="text-xs text-slate-500 uppercase">Contatos</p>
              </div>
            </div>

            <div className="space-y-3 mt-4">
              {pieData.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }}></div>
                    <span className="text-slate-600">{item.name}</span>
                  </div>
                  <span className="font-semibold text-slate-800">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tabela de Disparos com Paginação */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center">
          <div>
            <h3 className="text-lg font-bold text-slate-800">Detalhamento dos Disparos</h3>
            <p className="text-sm text-slate-500 mt-1">
              Mostrando {((pagination.currentPage - 1) * pagination.pageSize) + 1}-{Math.min(pagination.currentPage * pagination.pageSize, pagination.totalCount)} de {pagination.totalCount.toLocaleString()} registros
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-500 font-medium">
              <tr>
                <th className="px-6 py-4">Nome do Contato</th>
                <th className="px-6 py-4">Telefone</th>
                <th className="px-6 py-4">Data/Hora Envio</th>
                <th className="px-6 py-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.pageData.length > 0 ? data.pageData.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 font-medium text-slate-700">{row.nome}</td>
                  <td className="px-6 py-4 text-slate-500">{row.tel}</td>
                  <td className="px-6 py-4 text-slate-500">{row.data}</td>
                  <td className="px-6 py-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold
                      ${row.status === 'Sucesso' ? 'bg-green-100 text-green-700' :
                        row.status === 'Erro' ? 'bg-red-100 text-red-700' :
                        'bg-slate-100 text-slate-600'}`}>
                      {row.status}
                    </span>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td className="px-6 py-8 text-center text-slate-500" colSpan="4">
                    {data.loading ? "Carregando..." : "Nenhum registro encontrado"}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Controle de Paginação */}
        {pagination.totalPages > 1 && (
          <div className="p-4 border-t border-slate-100 bg-slate-50">
            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-600">
                Página {pagination.currentPage} de {pagination.totalPages}
              </div>
              <div className="flex items-center gap-2">
                {/* Botão Anterior */}
                <button
                  onClick={() => changePage(pagination.currentPage - 1)}
                  disabled={pagination.currentPage === 1 || data.loading}
                  className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                    pagination.currentPage === 1 || data.loading
                      ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Anterior
                </button>

                {/* Informações da página */}
                <span className="px-3 py-1 text-sm text-slate-600">
                  {((pagination.currentPage - 1) * pagination.pageSize) + 1}-{Math.min(pagination.currentPage * pagination.pageSize, pagination.totalCount)}
                </span>

                {/* Botão Próxima */}
                <button
                  onClick={() => changePage(pagination.currentPage + 1)}
                  disabled={pagination.currentPage === pagination.totalPages || data.loading}
                  className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                    pagination.currentPage === pagination.totalPages || data.loading
                      ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Próxima
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Loading overlay */}
      {data.loading && (
        <div className="fixed inset-0 bg-white bg-opacity-75 flex items-center justify-center z-50">
          <div className="text-center">
            <RefreshCw size={48} className="text-blue-600 animate-spin mx-auto mb-4" />
            <p className="text-slate-600 font-medium">Carregando dados do Supabase...</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;