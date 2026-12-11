import React from 'react';
import { Box, Paper, Typography, useTheme } from '@mui/material';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

interface ChartData {
  title: string;
  type: 'multi_line' | 'bar' | 'area';
  categories: string[];
  series: {
    name: string;
    data: number[];
  }[];
}

interface AnalyticsChartProps {
  data: ChartData;
}

const AnalyticsChart: React.FC<AnalyticsChartProps> = ({ data }) => {
  const theme = useTheme();

  // Transform data for Recharts
  const chartData = data.categories.map((category, index) => {
    const item: Record<string, any> = { name: category };
    data.series.forEach((serie) => {
      item[serie.name] = serie.data[index];
    });
    return item;
  });

  const colors = [
    theme.palette.primary.main,
    theme.palette.secondary.main,
    theme.palette.success.main,
    theme.palette.warning.main,
  ];

  const renderChart = () => {
    switch (data.type) {
      case 'multi_line':
        return (
          <LineChart data={chartData}>
            <CartesianGrid
              strokeDasharray='3 3'
              stroke={theme.palette.divider}
            />
            <XAxis dataKey='name' stroke={theme.palette.text.secondary} />
            <YAxis stroke={theme.palette.text.secondary} />
            <Tooltip
              contentStyle={{
                backgroundColor: theme.palette.background.paper,
                border: `1px solid ${theme.palette.divider}`,
                borderRadius: 8,
              }}
            />
            <Legend />
            {data.series.map((serie, index) => (
              <Line
                key={serie.name}
                type='monotone'
                dataKey={serie.name}
                stroke={colors[index % colors.length]}
                strokeWidth={3}
                dot={{ r: 4 }}
                activeDot={{ r: 8 }}
              />
            ))}
          </LineChart>
        );
      case 'bar':
        return (
          <BarChart data={chartData}>
            <CartesianGrid
              strokeDasharray='3 3'
              stroke={theme.palette.divider}
            />
            <XAxis dataKey='name' stroke={theme.palette.text.secondary} />
            <YAxis stroke={theme.palette.text.secondary} />
            <Tooltip
              contentStyle={{
                backgroundColor: theme.palette.background.paper,
                border: `1px solid ${theme.palette.divider}`,
                borderRadius: 8,
              }}
            />
            <Legend />
            {data.series.map((serie, index) => (
              <Bar
                key={serie.name}
                dataKey={serie.name}
                fill={colors[index % colors.length]}
                radius={[4, 4, 0, 0]}
              />
            ))}
          </BarChart>
        );
      case 'area':
        return (
          <AreaChart data={chartData}>
            <defs>
              {data.series.map((_serie, index) => (
                <linearGradient
                  key={`color${index}`}
                  id={`color${index}`}
                  x1='0'
                  y1='0'
                  x2='0'
                  y2='1'
                >
                  <stop
                    offset='5%'
                    stopColor={colors[index % colors.length]}
                    stopOpacity={0.8}
                  />
                  <stop
                    offset='95%'
                    stopColor={colors[index % colors.length]}
                    stopOpacity={0}
                  />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid
              strokeDasharray='3 3'
              stroke={theme.palette.divider}
            />
            <XAxis dataKey='name' stroke={theme.palette.text.secondary} />
            <YAxis stroke={theme.palette.text.secondary} />
            <Tooltip
              contentStyle={{
                backgroundColor: theme.palette.background.paper,
                border: `1px solid ${theme.palette.divider}`,
                borderRadius: 8,
              }}
            />
            <Legend />
            {data.series.map((serie, index) => (
              <Area
                key={serie.name}
                type='monotone'
                dataKey={serie.name}
                stroke={colors[index % colors.length]}
                fillOpacity={1}
                fill={`url(#color${index})`}
              />
            ))}
          </AreaChart>
        );
      default:
        return null;
    }
  };

  return (
    <Paper sx={{ p: 3, height: 400, display: 'flex', flexDirection: 'column' }}>
      <Typography variant='h6' gutterBottom fontWeight='bold'>
        {data.title}
      </Typography>
      <Box flexGrow={1} width='100%' minHeight={0}>
        <ResponsiveContainer width='100%' height='100%'>
          {renderChart()}
        </ResponsiveContainer>
      </Box>
    </Paper>
  );
};

export default AnalyticsChart;
